import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { css, keyframes } from '@emotion/css';
import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';
import { APP_SHELL_HEADER_SELECTOR } from '~/constants/appShell';
import {
  WEBSITE_AGENT_UI_ATTRIBUTE,
  countControlsUnder,
  findWebsiteAgentElement,
  isCoveredOnScreen,
  readWebsiteAgentPage
} from '~/helpers/websiteAgentPage';
import AssistantFace from '~/components/AssistantFace';
import GuideSpotlightRing from '~/components/GuideSpotlightRing';
import {
  ASSISTANT_DOCK_NARROW_MAX_WIDTH,
  getAssistantDockLayoutRevision,
  minimizeAssistantDockForTour,
  notifyAssistantDockLayoutChanged,
  nudgeAssistantDockAwayFrom,
  openAssistantDock,
  restoreAssistantDockAfterTour,
  subscribeAssistantDockLayout,
  type DockRectLike
} from './AssistantDock/dockState';
import { releaseScrollAnchorTopPin } from '~/helpers/scrollAnchorRestorationCoordinator';
import {
  TWINKLE_GUIDE_TARGET_LABELS,
  findGuideSpotlightTargetElement,
  isGuideTargetElementCurrent,
  type TwinkleGuideTargetId
} from '~/helpers/guideSpotlight';
import {
  GUIDE_TOUR_TARGET_WAIT_MS,
  advanceGuideTour,
  createGuideTourState,
  guideTourNavigationFor,
  guideTourNavigationReplaces,
  guideTourPrimaryLabel,
  guideTourRouteDecision,
  guideTourStepLabel,
  isSameGuideTourRoute,
  safeGuideTourResultPath,
  type GuideTourAction,
  type GuideTourState,
  type GuideTourStep
} from '~/helpers/guideTour';
import { waitForGuideTargetElement } from '~/helpers/guidePhoneMenu';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';

export type WebsiteAgentSpotlightAction =
  'next' | 'clicked' | 'ended' | 'dismissed' | 'navigated' | 'replaced';

// A multi-step guided tour (`spotlight_ui` with `steps`): the member drives
// it with Back / Next / Done at their own pace, across pages and inside
// modals (Twinkle Trade's Forge, Satchel and Auction House).
interface GuideTour {
  state: GuideTourState;
  assistant: 'Zero' | 'Ciel' | null;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  // Bumped by every Back/Next so a slow step never lands after a newer one.
  moveToken: number;
  // The exact stop (page + tour params, see guideTourRouteKey) the member
  // should be on: where the tour last sent them, or the page a step started
  // on. Arriving there is the tour's own move; any other route is the
  // member's, and jumps to that stop of the tour or ends it.
  expectedRoute: string;
  // Step 1 is on screen. Until then any other route cancels the start.
  started: boolean;
  closed: boolean;
  // Feature Health: this tour's terminal outcome (completed or dismissed)
  // was reported. At most once, and only after 'started'.
  healthEnded?: boolean;
}

interface Spotlight {
  ref: string;
  guideTarget?: TwinkleGuideTargetId;
  assistant: 'Zero' | 'Ciel' | null;
  // null only for a tour step whose anchor is not on screen (yet): the
  // caption card waits at the bottom of the screen instead of next to it.
  element: Element | null;
  caption: string;
  waitForUser: boolean;
  // how soon a spotlight nobody waits on fades (default a minute)
  autoDismissMs?: number;
  // guide spotlights are non-blocking: clicking away outside the callout
  // card dismisses cleanly, and the floating dock stays accessible as a pill
  dismissOnOutsideClick?: boolean;
  tour?: GuideTour;
  // The tour is moving to another step (navigating / waiting for its anchor).
  tourMoving?: boolean;
  finish(action: WebsiteAgentSpotlightAction): void;
}

// One spotlight at a time, shown by the website agent bridge and drawn by the
// component below.
let current: Spotlight | null = null;
const listeners = new Set<() => void>();
const SPOTLIGHT_SETTLE_MS = 6_000;
const SPOTLIGHT_OFF_SCREEN_MS = 350;
const MEMBER_SCROLL_EVENTS = ['wheel', 'touchmove'] as const;
// Roughly the header's height, and the phone's bottom bar.
const SPOTLIGHT_EDGE = 56;

function setCurrent(next: Spotlight | null) {
  current = next;
  listeners.forEach((listener) => listener());
  announceWebsiteAgentUiChange();
}

// Lets a voice call refresh what Zero or Ciel know of the screen as soon as
// their own prompt or spotlight appears or goes away.
function announceWebsiteAgentUiChange() {
  setTimeout(() => {
    window.dispatchEvent(new Event('website-agent-ui-changed'));
  }, 350);
}

// Points at the element Zero or Ciel chose (a ref from their last look at
// the page). Resolves when the user answers, or at once when the agent is
// not waiting for them.
export function showWebsiteAgentSpotlight({
  ref,
  caption,
  waitForUser,
  assistant = null
}: {
  ref: string;
  caption: string;
  waitForUser: boolean;
  assistant?: 'Zero' | 'Ciel' | null;
}): Promise<{
  ok?: boolean;
  shown: boolean;
  userAction?: WebsiteAgentSpotlightAction;
  code?: string;
  error?: string;
  pageNow?: ReturnType<typeof readWebsiteAgentPage>;
}> {
  const element = findWebsiteAgentElement(ref);
  if (!element || !element.isConnected) {
    return Promise.resolve({
      ok: false,
      shown: false,
      code: 'stale_page',
      error: 'Page changed; select a current ref from pageNow.',
      pageNow: readWebsiteAgentPage()
    });
  }
  // Centred first, so a bar fixed to the screen's edge doesn't count as
  // covering it; whatever still sits on top has to be closed. Released first
  // so the post-navigation top pin doesn't undo the centring.
  releaseScrollAnchorTopPin();
  element.scrollIntoView({ block: 'center' });
  if (isCoveredOnScreen(element)) {
    return Promise.resolve({
      shown: false,
      error:
        'Something is on top of that (an open menu, drawer or dialog), so the user cannot see it. Close that first, then read the page again.'
    });
  }
  return spotlightElement({ ref, element, caption, waitForUser, assistant });
}

// A spotlight on an element the website itself found (not one of Zero's or
// Ciel's page refs): the Wand demo's "show me the real one" cue
// (components/SponsoredHelp/wandSpotlight.ts). Same look and dismissal; it
// ends when the element leaves the page, since there is no ref to follow,
// and is skipped when something covers the element.
export function showElementSpotlight({
  element,
  caption,
  assistant = null,
  autoDismissMs
}: {
  element: Element;
  caption: string;
  assistant?: 'Zero' | 'Ciel' | null;
  autoDismissMs?: number;
}) {
  releaseScrollAnchorTopPin();
  element.scrollIntoView({ block: 'center' });
  // Like the agent path: never point a cutout at something the member
  // cannot see or tap (an open menu, drawer or dialog sits on top).
  if (isCoveredOnScreen(element)) {
    return Promise.resolve({ shown: false });
  }
  return spotlightElement({
    ref: '',
    element,
    caption,
    waitForUser: false,
    assistant,
    autoDismissMs
  });
}

// Reusable platform-wide live UI spotlight (`spotlight_ui`): smoothly scrolls
// a validated `data-twinkle-guide` anchor into view, draws a crisp animated
// spotlight ring + friendly callout bubble that never blocks clicks, and
// dismisses naturally on tap, click-away, or after ~10s. On desktop (> 767px),
// the floating dock stays open side-by-side and nudges away if it overlaps the
// anchor; on phones (<= 767px), it auto-minimizes to its 1-tap Peek Pill and
// restores when the tour/spotlight ends.
export function showGuideSpotlight({
  target,
  element,
  caption,
  assistant = null,
  autoDismissMs = 10_000
}: {
  target: TwinkleGuideTargetId;
  element: Element;
  caption: string;
  assistant?: 'Zero' | 'Ciel' | null;
  autoDismissMs?: number;
}) {
  releaseScrollAnchorTopPin();
  // Position synchronously before checking occlusion and dock overlap so
  // getBoundingClientRect() reflects the real on-screen target box.
  element.scrollIntoView({ block: 'center' });
  if (isCoveredOnScreen(element)) {
    return Promise.resolve({
      shown: false,
      error:
        'Something is on top of that control (an open menu, drawer, or modal).'
    });
  }
  return spotlightElement({
    ref: '',
    guideTarget: target,
    element,
    caption,
    waitForUser: false,
    assistant,
    autoDismissMs,
    dismissOnOutsideClick: true
  });
}

const SCROLL_SETTLE_MAX_WAIT_MS = 450;

let pendingScrollSettle: { owner: Spotlight | null; cancel: () => void } | null =
  null;

function cancelPendingScrollSettle(onlyOwner?: Spotlight | null) {
  if (!pendingScrollSettle) return;
  if (onlyOwner !== undefined && pendingScrollSettle.owner !== onlyOwner) {
    return;
  }
  const { cancel } = pendingScrollSettle;
  pendingScrollSettle = null;
  cancel();
}

// Re-measures an element after scrollIntoView settles (2 stable frames or
// timeout) so pre-scroll coordinates never trigger unnecessary dock jumps.
// Returns a cancel handle that clears any queued animation frame immediately.
function afterElementScrollSettles(
  element: Element,
  isCancelled: () => boolean,
  onSettled: (rect: DOMRect) => void
): () => void {
  let cancelled = false;
  let rafId: number | null = null;
  const cancel = () => {
    cancelled = true;
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
  if (typeof requestAnimationFrame !== 'function') {
    if (!isCancelled() && element.isConnected) {
      onSettled(element.getBoundingClientRect());
    }
    return cancel;
  }
  let prev = element.getBoundingClientRect();
  let stableFrames = 0;
  const startedAt = Date.now();

  function step() {
    rafId = null;
    if (cancelled || isCancelled() || !element.isConnected) return;
    const next = element.getBoundingClientRect();
    if (
      Math.abs(next.top - prev.top) < 1 &&
      Math.abs(next.left - prev.left) < 1
    ) {
      stableFrames += 1;
    } else {
      stableFrames = 0;
      prev = next;
    }
    if (
      stableFrames >= 2 ||
      Date.now() - startedAt >= SCROLL_SETTLE_MAX_WAIT_MS
    ) {
      onSettled(next);
      return;
    }
    rafId = requestAnimationFrame(step);
  }
  rafId = requestAnimationFrame(step);
  return cancel;
}

// On narrow viewports (<= 767px), auto-minimize the dock to its 1-tap Peek
// Pill (restored when the tour/spotlight ends). On desktop (> 767px), keep the
// dock open side-by-side and nudge it to a clear edge if it overlaps the
// target after scrolling settles.
function avoidDockCoveringTarget(
  element: Element,
  owner: Spotlight | null,
  isCancelled: () => boolean = () => false
) {
  cancelPendingScrollSettle();
  if (typeof window === 'undefined') return;
  if (window.innerWidth <= ASSISTANT_DOCK_NARROW_MAX_WIDTH) {
    minimizeAssistantDockForTour();
    return;
  }
  let completed = false;
  const cancel = afterElementScrollSettles(element, isCancelled, (settledRect) => {
    completed = true;
    if (pendingScrollSettle?.owner === owner) pendingScrollSettle = null;
    if (window.innerWidth <= ASSISTANT_DOCK_NARROW_MAX_WIDTH) {
      minimizeAssistantDockForTour();
      return;
    }
    nudgeAssistantDockAwayFrom(settledRect);
    notifyAssistantDockLayoutChanged();
  });
  if (!completed) {
    pendingScrollSettle = { owner, cancel };
  }
}

// The tour on screen, or still starting (waiting for Step 1's anchor). One at
// a time: a new tour cancels the old one.
let activeTour: GuideTour | null = null;

function currentRoute() {
  return `${window.location.pathname}${window.location.search}`;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Feature Health (guided_tour): counts only. The tour is named by its first
// step's target; detail and meta carry allowlisted target ids, never captions.
function reportGuideTour(
  tour: GuideTour,
  outcome: 'started' | 'step_viewed' | 'completed' | 'dismissed' | 'target_missing',
  detail: string,
  meta: Record<string, string | number> = {}
) {
  reportFeatureHealth({
    feature: 'guided_tour',
    outcome,
    detail,
    meta: {
      tour: tour.state.steps[0]?.target || '',
      step: tour.state.index + 1,
      steps: tour.state.steps.length,
      ...meta
    }
  });
}

// Closes a tour, reporting how a STARTED tour ended (completed, or dismissed
// with a reason) at most once. A tour that never started reports nothing.
function endGuideTour(
  tour: GuideTour,
  outcome: 'completed' | 'dismissed',
  detail: string
) {
  if (tour.started && !tour.closed && !tour.healthEnded) {
    tour.healthEnded = true;
    reportGuideTour(tour, outcome, detail);
  }
  closeGuideTour(tour);
}

function closeGuideTour(tour: GuideTour) {
  cancelPendingScrollSettle();
  tour.closed = true;
  // Cancels a step still waiting for its anchor.
  tour.moveToken += 1;
  if (activeTour === tour) activeTour = null;
  if (current?.tour === tour) setCurrent(null);
  restoreAssistantDockAfterTour();
}

// Navigates for a tour step (when the step lives elsewhere) and waits for its
// anchor. The stop it heads to becomes the tour's expected route, so the
// route change it causes never ends the tour while any other one does.
async function navigateForTourStep({
  tour,
  step,
  timeoutMs,
  cancelled
}: {
  tour: GuideTour;
  step: GuideTourStep;
  timeoutMs: number;
  cancelled: () => boolean;
}) {
  const from = currentRoute();
  const to = guideTourNavigationFor(step, from);
  if (!to) {
    tour.expectedRoute = from;
    return waitForGuideTargetElement(step.target, timeoutMs, cancelled);
  }
  tour.expectedRoute = to;
  // The first move keeps the member's own page in history (Back returns to
  // it); later moves between /ai-cards panels replace each other.
  tour.navigate(to, {
    replace: tour.started && guideTourNavigationReplaces(from, to)
  });
  await wait(60);
  return waitForGuideTargetElement(step.target, timeoutMs, cancelled);
}

// Same rule as the first step and single-step spotlights: never ring an
// anchor something else (an open card, menu or dialog) sits on top of. The
// step's caption still shows, and the layer rings the anchor once it is clear.
function uncoveredTourElement(element: Element | null) {
  if (!element) return null;
  releaseScrollAnchorTopPin();
  element.scrollIntoView({ block: 'center' });
  return isCoveredOnScreen(element) ? null : element;
}

function showTourStep(tour: GuideTour, element: Element | null) {
  const step = tour.state.steps[tour.state.index];
  reportGuideTour(
    tour,
    'step_viewed',
    `${step.target}:${tour.state.index + 1}`
  );
  if (element) {
    releaseScrollAnchorTopPin();
    element.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  const spotlight: Spotlight = {
    ref: '',
    guideTarget: step.target,
    assistant: tour.assistant,
    element,
    caption: step.caption,
    waitForUser: false,
    tour,
    // Shared by this step's "moving" copies, so it matches on the tour.
    finish(action) {
      endGuideTour(tour, 'dismissed', `${step.target}:${action}`);
    }
  };
  setCurrent(spotlight);
  if (element) {
    avoidDockCoveringTarget(
      element,
      spotlight,
      () => current !== spotlight || tour.closed
    );
  }
}

/**
 * Starts a multi-step guided tour: goes to the first step's page, waits for
 * its anchor, and shows Step 1 of N. Resolves as soon as the first step is on
 * screen so Zero/Ciel can finish replying while the member steps through.
 */
export async function startGuideTour({
  steps,
  assistant = null,
  navigate
}: {
  steps: GuideTourStep[];
  assistant?: 'Zero' | 'Ciel' | null;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}): Promise<{
  ok: boolean;
  shown: boolean;
  target: TwinkleGuideTargetId;
  stepCount: number;
  path: string;
  error?: string;
}> {
  // A visible tour that this one replaces ends as dismissed (replaced).
  if (activeTour) {
    const replaced = activeTour;
    endGuideTour(
      replaced,
      'dismissed',
      `${replaced.state.steps[replaced.state.index]?.target || ''}:replaced`
    );
  }
  const tour: GuideTour = {
    state: createGuideTourState(steps),
    assistant,
    navigate,
    moveToken: 0,
    expectedRoute: currentRoute(),
    started: false,
    closed: false
  };
  activeTour = tour;
  const first = steps[0];
  const token = tour.moveToken;
  const element = await navigateForTourStep({
    tour,
    step: first,
    timeoutMs: 4_000,
    cancelled: () => tour.closed || token !== tour.moveToken
  });
  // Raw URLs can carry search filters (an owner's username): only an
  // allowlisted route goes back to Zero/Ciel.
  const base = {
    target: first.target,
    stepCount: steps.length,
    path: safeGuideTourResultPath(currentRoute())
  };
  if (tour.closed || token !== tour.moveToken) {
    if (!tour.closed) closeGuideTour(tour);
    return {
      ok: false,
      shown: false,
      ...base,
      error: 'The member moved to another page before the tour started.'
    };
  }
  if (!element) {
    reportGuideTour(tour, 'target_missing', first.target);
    closeGuideTour(tour);
    return {
      ok: false,
      shown: false,
      ...base,
      error: 'That button is not visible on the current screen right now.'
    };
  }
  if (!uncoveredTourElement(element)) {
    closeGuideTour(tour);
    return {
      ok: false,
      shown: false,
      ...base,
      error: 'Something is on top of that control (an open menu, drawer, or modal).'
    };
  }
  tour.started = true;
  current?.finish('replaced');
  reportGuideTour(tour, 'started', first.target);
  showTourStep(tour, element);
  return { ok: true, shown: true, ...base };
}

// Shows a step once its anchor is ready (or the wait for it ran out), unless
// the tour closed or moved on meanwhile.
async function settleTourStep(
  tour: GuideTour,
  token: number,
  element: Promise<Element | null>
) {
  const found = await element;
  if (tour.closed || token !== tour.moveToken) return;
  if (!found) {
    reportGuideTour(
      tour,
      'target_missing',
      tour.state.steps[tour.state.index].target
    );
  }
  // A missing or covered anchor still shows the step's caption (no ring);
  // the layer keeps looking for it in case it renders a moment later.
  showTourStep(tour, uncoveredTourElement(found));
}

function beginTourMove(tour: GuideTour) {
  cancelPendingScrollSettle();
  const token = ++tour.moveToken;
  if (current?.tour === tour) setCurrent({ ...current, tourMoving: true });
  return token;
}

// Back / Next / Done / close from the tour card.
async function moveGuideTour(tour: GuideTour, action: GuideTourAction) {
  if (tour.closed) return;
  const nextState = advanceGuideTour(tour.state, action);
  if (nextState.done) {
    const step = tour.state.steps[tour.state.index];
    if (action === 'close') {
      endGuideTour(tour, 'dismissed', `${step.target}:close`);
    } else {
      endGuideTour(tour, 'completed', tour.state.steps[0].target);
    }
    return;
  }
  if (nextState.index === tour.state.index) return;
  tour.state = nextState;
  const token = beginTourMove(tour);
  await settleTourStep(
    tour,
    token,
    navigateForTourStep({
      tour,
      step: nextState.steps[nextState.index],
      timeoutMs: GUIDE_TOUR_TARGET_WAIT_MS,
      cancelled: () => tour.closed || token !== tour.moveToken
    })
  );
}

/**
 * The member changed the URL (browser Back/Forward, closing a modal that
 * drops `?panel=`, a link): compares the full page + tour params against the
 * stop the tour expects. Its own moves pass; another stop of this tour jumps
 * there; anywhere else ends the tour, even while it still waits for an anchor.
 */
function reconcileGuideTourRoute(route: string) {
  const tour = activeTour;
  if (!tour || tour.closed) return;
  const decision = guideTourRouteDecision({
    steps: tour.state.steps,
    index: tour.state.index,
    expectedRoute: tour.expectedRoute,
    route,
    started: tour.started
  });
  if (decision.kind === 'stay') return;
  if (decision.kind === 'end') {
    // Before Step 1 showed, this only cancels the start (nothing reported).
    endGuideTour(
      tour,
      'dismissed',
      `${tour.state.steps[tour.state.index].target}:left_route`
    );
    return;
  }
  tour.state = { ...tour.state, index: decision.index };
  tour.expectedRoute = route;
  const token = beginTourMove(tour);
  void settleTourStep(
    tour,
    token,
    waitForGuideTargetElement(
      tour.state.steps[decision.index].target,
      GUIDE_TOUR_TARGET_WAIT_MS,
      () => tour.closed || token !== tour.moveToken
    )
  );
}

function spotlightElement({
  ref,
  guideTarget,
  element,
  caption,
  waitForUser,
  assistant,
  autoDismissMs,
  dismissOnOutsideClick = false
}: {
  ref: string;
  guideTarget?: TwinkleGuideTargetId;
  element: Element;
  caption: string;
  waitForUser: boolean;
  assistant: 'Zero' | 'Ciel' | null;
  autoDismissMs?: number;
  dismissOnOutsideClick?: boolean;
}): Promise<{ shown: boolean; userAction?: WebsiteAgentSpotlightAction }> {
  current?.finish('replaced');
  return new Promise((resolve) => {
    let settled = false;
    const spotlight: Spotlight = {
      ref,
      guideTarget,
      assistant,
      element,
      caption,
      waitForUser,
      autoDismissMs,
      dismissOnOutsideClick,
      finish(action) {
        cancelPendingScrollSettle(spotlight);
        if (current === spotlight) setCurrent(null);
        if (action !== 'replaced') restoreAssistantDockAfterTour();
        if (settled) return;
        settled = true;
        resolve({ shown: true, userAction: action });
      }
    };
    setCurrent(spotlight);
    avoidDockCoveringTarget(element, spotlight, () => current !== spotlight);
    if (!waitForUser) {
      settled = true;
      resolve({ shown: true });
    }
  });
}

const appear = keyframes`
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
  to { opacity: 1; transform: none; }
`;

const GUTTER = 16;
const CARD_WIDTH = 320;
const SPOTLIGHT_PAD = 6;
const DOCK_CARD_GAP = 12;
const DOCK_OVERLAP_PENALTY = 100_000;
const DOCK_PROXIMITY_PENALTY = 1_000;

export function getVisibleAssistantDockRect(): DockRectLike | null {
  if (typeof document === 'undefined') return null;
  const dock = document.querySelector('[data-assistant-dock="true"]');
  if (!dock) return null;
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(dock);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
  }
  const rect = dock.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
}

function boxOverlapsRect(
  box: { left: number; top: number; width: number; height: number },
  rect: DockRectLike,
  pad = 0
) {
  return (
    box.left < rect.right + pad &&
    box.left + box.width > rect.left - pad &&
    box.top < rect.bottom + pad &&
    box.top + box.height > rect.top - pad
  );
}

function boxIntersectionArea(
  box: { left: number; top: number; width: number; height: number },
  rect: DockRectLike
) {
  const overlapX = Math.max(
    0,
    Math.min(box.left + box.width, rect.right) - Math.max(box.left, rect.left)
  );
  const overlapY = Math.max(
    0,
    Math.min(box.top + box.height, rect.bottom) - Math.max(box.top, rect.top)
  );
  return overlapX * overlapY;
}

function getCardBounds({
  cardHeight,
  viewportWidth,
  viewportHeight,
  bottomGutter
}: {
  cardHeight: number;
  viewportWidth?: number;
  viewportHeight?: number;
  bottomGutter?: number;
}) {
  const vw =
    viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const vh =
    viewportHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 800);
  const width = Math.min(CARD_WIDTH, Math.max(120, vw - GUTTER * 2));
  // Measure the real app shell header when pinned to the bottom (<= 767px
  // mobile nav + safe-area inset) so the callout never overlaps nav tabs.
  let resolvedBottomGutter = bottomGutter ?? GUTTER;
  if (bottomGutter === undefined && typeof document !== 'undefined') {
    const header = document.querySelector(APP_SHELL_HEADER_SELECTOR);
    if (header) {
      const headerRect = header.getBoundingClientRect();
      if (headerRect.height > 0 && headerRect.top > vh / 2) {
        resolvedBottomGutter = Math.max(
          GUTTER,
          Math.ceil(vh - headerRect.top) + 12
        );
      }
    }
  }
  const clampTop = (top: number) =>
    Math.min(
      Math.max(GUTTER, top),
      Math.max(GUTTER, vh - cardHeight - resolvedBottomGutter)
    );
  const clampLeft = (left: number) =>
    Math.min(Math.max(GUTTER, left), Math.max(GUTTER, vw - width - GUTTER));
  return { width, clampTop, clampLeft };
}

function horizontalSpotClearOfDock({
  preferredLeft,
  top,
  width,
  cardHeight,
  dockRect,
  clampLeft
}: {
  preferredLeft: number;
  top: number;
  width: number;
  cardHeight: number;
  dockRect: DockRectLike | null;
  clampLeft: (left: number) => number;
}) {
  const baseLeft = clampLeft(preferredLeft);
  if (
    !dockRect ||
    !boxOverlapsRect(
      { left: baseLeft, top, width, height: cardHeight },
      dockRect,
      DOCK_CARD_GAP
    )
  ) {
    return baseLeft;
  }
  const candidates = [
    clampLeft(dockRect.left - width - DOCK_CARD_GAP),
    clampLeft(dockRect.right + DOCK_CARD_GAP)
  ];
  let bestLeft = baseLeft;
  let bestScore = Infinity;
  for (const left of candidates) {
    const area = boxIntersectionArea(
      { left, top, width, height: cardHeight },
      dockRect
    );
    const score = area * 1000 + Math.abs(left - baseLeft);
    if (score < bestScore) {
      bestScore = score;
      bestLeft = left;
    }
  }
  return bestLeft;
}

// Clamps a fallback spot away from the visible floating dock so the tour
// popover (`Step X of Y` / `Next →`) never lands underneath AssistantDock.
function clampSpotAwayFromDock({
  spot,
  rect,
  width,
  cardHeight,
  dockRect,
  clampLeft,
  clampTop
}: {
  spot: { top: number; left: number };
  rect: DockRectLike;
  width: number;
  cardHeight: number;
  dockRect: DockRectLike;
  clampLeft: (left: number) => number;
  clampTop: (top: number) => number;
}) {
  if (!boxOverlapsRect({ ...spot, width, height: cardHeight }, dockRect, 0)) {
    return spot;
  }
  const candidates = [
    { top: spot.top, left: clampLeft(dockRect.left - width - DOCK_CARD_GAP) },
    { top: spot.top, left: clampLeft(dockRect.right + DOCK_CARD_GAP) },
    { top: clampTop(dockRect.bottom + DOCK_CARD_GAP), left: spot.left },
    {
      top: clampTop(dockRect.top - cardHeight - DOCK_CARD_GAP),
      left: spot.left
    }
  ];
  let best = spot;
  let bestRank = Infinity;
  for (const candidate of candidates) {
    const box = { ...candidate, width, height: cardHeight };
    const dockArea = boxIntersectionArea(box, dockRect);
    const targetArea = boxIntersectionArea(box, {
      left: rect.left - SPOTLIGHT_PAD,
      top: rect.top - SPOTLIGHT_PAD,
      right: rect.right + SPOTLIGHT_PAD,
      bottom: rect.bottom + SPOTLIGHT_PAD,
      width: rect.width + SPOTLIGHT_PAD * 2,
      height: rect.height + SPOTLIGHT_PAD * 2
    });
    const distance =
      Math.abs(candidate.left - spot.left) + Math.abs(candidate.top - spot.top);
    const rank =
      (dockArea > 0 ? 1_000_000_000 + dockArea * 1_000 : 0) +
      (targetArea > 0 ? 1_000_000 + targetArea : 0) +
      distance;
    if (rank < bestRank) {
      bestRank = rank;
      best = candidate;
    }
  }
  return best;
}

// Where the caption card goes: next to the element (below, above, right or
// left, plus dock-cleared below/above variants), kept on screen (including
// above any bottom-pinned mobile nav bar), off the element itself, off the
// floating AssistantDock, and wherever it hides the fewest other buttons and
// links.
export function cardSpots({
  rect,
  cardHeight,
  dockRect,
  viewportWidth,
  viewportHeight,
  bottomGutter
}: {
  rect: DockRectLike;
  cardHeight: number;
  dockRect?: DockRectLike | null;
  viewportWidth?: number;
  viewportHeight?: number;
  bottomGutter?: number;
}) {
  const gap = SPOTLIGHT_PAD + 12;
  const resolvedDock =
    dockRect !== undefined ? dockRect : getVisibleAssistantDockRect();
  const { width, clampTop, clampLeft } = getCardBounds({
    cardHeight,
    viewportWidth,
    viewportHeight,
    bottomGutter
  });
  const centredLeft = rect.left + rect.width / 2 - width / 2;
  const middleTop = rect.top + rect.height / 2 - cardHeight / 2;
  const belowTop = clampTop(rect.bottom + gap);
  const aboveTop = clampTop(rect.top - gap - cardHeight);
  const spots = [
    { top: belowTop, left: clampLeft(centredLeft) },
    { top: aboveTop, left: clampLeft(centredLeft) },
    { top: clampTop(middleTop), left: clampLeft(rect.right + gap) },
    { top: clampTop(middleTop), left: clampLeft(rect.left - gap - width) },
    {
      top: belowTop,
      left: horizontalSpotClearOfDock({
        preferredLeft: centredLeft,
        top: belowTop,
        width,
        cardHeight,
        dockRect: resolvedDock,
        clampLeft
      })
    },
    {
      top: aboveTop,
      left: horizontalSpotClearOfDock({
        preferredLeft: centredLeft,
        top: aboveTop,
        width,
        cardHeight,
        dockRect: resolvedDock,
        clampLeft
      })
    }
  ];
  return { width, spots, clampTop, clampLeft, dockRect: resolvedDock };
}

// Which spot, chosen once per spotlight (and recomputed after any dock nudge):
// off the element itself, clear of the visible floating AssistantDock, and
// hiding the fewest other buttons and links, so the card never sits on the
// thing it tells the user to tap next or underneath AssistantDock. (Counting
// controls reads the whole page, so it never runs per frame while scrolling.)
export function chooseCardSpot({
  rect,
  cardHeight,
  target,
  dockRect,
  viewportWidth,
  viewportHeight,
  bottomGutter
}: {
  rect: DockRectLike;
  cardHeight: number;
  target: Element | null;
  dockRect?: DockRectLike | null;
  viewportWidth?: number;
  viewportHeight?: number;
  bottomGutter?: number;
}) {
  const { width, spots, dockRect: resolvedDock } = cardSpots({
    rect,
    cardHeight,
    dockRect,
    viewportWidth,
    viewportHeight,
    bottomGutter
  });
  const covers = (box: { top: number; left: number }) =>
    boxOverlapsRect({ ...box, width, height: cardHeight }, rect, SPOTLIGHT_PAD);
  const scoreSpot = (box: { top: number; left: number }) => {
    const fullBox = { ...box, width, height: cardHeight };
    const controls =
      target && typeof document !== 'undefined'
        ? countControlsUnder(fullBox, target)
        : 0;
    if (!resolvedDock) return controls;
    const dockOverlap = boxIntersectionArea(fullBox, resolvedDock);
    if (dockOverlap > 0) return controls + DOCK_OVERLAP_PENALTY + dockOverlap;
    if (boxOverlapsRect(fullBox, resolvedDock, DOCK_CARD_GAP - 4)) {
      return controls + DOCK_PROXIMITY_PENALTY;
    }
    return controls;
  };
  let best = -1;
  let bestScore = Infinity;
  spots.forEach((box, index) => {
    if (covers(box)) return;
    const score = scoreSpot(box);
    if (score < bestScore) {
      best = index;
      bestScore = score;
    }
  });
  if (best !== -1) return best;
  // Fallback when every directional spot covers the target (e.g. a very large
  // anchor): still strongly prefer spots away from AssistantDock.
  let fallback = 0;
  let fallbackScore = Infinity;
  spots.forEach((box, index) => {
    const score = scoreSpot(box);
    if (score < fallbackScore) {
      fallback = index;
      fallbackScore = score;
    }
  });
  return fallback;
}

export function resolveCardSpot({
  rect,
  cardHeight,
  spotIndex,
  dockRect,
  viewportWidth,
  viewportHeight,
  bottomGutter
}: {
  rect: DockRectLike;
  cardHeight: number;
  spotIndex: number;
  dockRect?: DockRectLike | null;
  viewportWidth?: number;
  viewportHeight?: number;
  bottomGutter?: number;
}) {
  const {
    width,
    spots,
    clampLeft,
    clampTop,
    dockRect: resolvedDock
  } = cardSpots({
    rect,
    cardHeight,
    dockRect,
    viewportWidth,
    viewportHeight,
    bottomGutter
  });
  const chosen = spots[spotIndex] || spots[0];
  if (!resolvedDock) return chosen;
  return clampSpotAwayFromDock({
    spot: chosen,
    rect,
    width,
    cardHeight,
    dockRect: resolvedDock,
    clampLeft,
    clampTop
  });
}

export default function WebsiteAgentSpotlight() {
  return (
    <>
      <SpotlightLayer />
      <PermissionPromptLayer />
    </>
  );
}

// Zero or Ciel are doing something on the page for a reply: their floating
// chat window comes up so the user can keep talking to them here.
export function noteWebsiteAgentWorking(assistant: 'Zero' | 'Ciel' | null) {
  if (assistant) openAssistantDock(assistant);
}

// A blocking permission or purchase prompt of theirs is on screen (hides the
// dock in text mode / compacts it in voice mode). Non-blocking spotlights and
// guided tours keep Zero/Ciel's floating chat window visible & undimmed beside
// them on desktop (or tucked into the 1-tap Peek Pill on phones).
export function useWebsiteAgentOverlayActive() {
  const prompt = useSyncExternalStore(
    (listener) => {
      promptListeners.add(listener);
      return () => promptListeners.delete(listener);
    },
    () => currentPrompt
  );
  return Boolean(prompt);
}

export function useGuideSpotlightState() {
  const spotlight = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current
  );
  const [targetNearBottom, setTargetNearBottom] = useState(false);

  useEffect(() => {
    if (!spotlight?.guideTarget) {
      setTargetNearBottom(false);
      return;
    }
    const update = () => {
      const element = spotlight.element;
      if (
        !element ||
        !isGuideTargetElementCurrent(element, spotlight.guideTarget) ||
        typeof window === 'undefined'
      ) {
        setTargetNearBottom(false);
        return;
      }
      const rect = element.getBoundingClientRect();
      setTargetNearBottom(rect.bottom > window.innerHeight * 0.65);
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [spotlight]);

  if (!spotlight?.guideTarget) {
    return { active: false, targetLabel: '', targetNearBottom: false };
  }
  return {
    active: true,
    targetLabel: TWINKLE_GUIDE_TARGET_LABELS[spotlight.guideTarget] || 'Tour',
    targetNearBottom,
    ...(spotlight.tour
      ? {
          tourStep: spotlight.tour.state.index + 1,
          tourStepCount: spotlight.tour.state.steps.length
        }
      : {})
  };
}

// A coin purchase Zero or Ciel ask about. Every word comes from the
// website, which writes it from the purchase itself (what, for which chat,
// card, post or theme, and the price); the agent's wording is never shown.
export interface WebsiteAgentPurchase {
  headline: string;
  note?: string;
  price: number;
  balance: number;
  left: number;
}

// Asking the user, on whatever page they are on, to allow a task Zero or
// Ciel described (the website agent's permission prompt).
interface PermissionPrompt {
  summary: string;
  // Longer text the answer covers (e.g. the exact plan and sharing notice
  // for Lumine), shown below the question.
  details?: string;
  // The yes button's words, when a plain yes would undersell it (a purchase:
  // "Yes, spend 20 coins").
  confirmLabel?: string;
  // Shown instead of summary and details for a coin purchase.
  purchase?: WebsiteAgentPurchase;
  assistant: 'Zero' | 'Ciel' | null;
  finish(decision: 'allow' | 'deny' | 'replaced'): void;
}
let currentPrompt: PermissionPrompt | null = null;
const promptListeners = new Set<() => void>();
function setCurrentPrompt(next: PermissionPrompt | null) {
  currentPrompt = next;
  promptListeners.forEach((listener) => listener());
  announceWebsiteAgentUiChange();
}

// The user moved on (sent a new message): whatever Zero or Ciel were
// waiting on ends now, so their reply finishes instead of holding the chat.
export function dismissWebsiteAgentPrompts() {
  currentPrompt?.finish('deny');
  // A guided tour is not waiting on anyone: chatting with Zero/Ciel while
  // stepping through it keeps it on screen.
  if (!current?.tour) current?.finish('ended');
}

export function askWebsiteAgentPermission({
  summary,
  details = '',
  confirmLabel = '',
  purchase,
  assistant = null
}: {
  summary: string;
  details?: string;
  confirmLabel?: string;
  purchase?: WebsiteAgentPurchase;
  assistant?: 'Zero' | 'Ciel' | null;
}): Promise<{ decision: 'allow' | 'deny' | 'replaced' }> {
  currentPrompt?.finish('replaced');
  return new Promise((resolve) => {
    const prompt: PermissionPrompt = {
      summary,
      details: details || undefined,
      confirmLabel: confirmLabel || undefined,
      purchase,
      assistant,
      finish(decision) {
        if (currentPrompt === prompt) setCurrentPrompt(null);
        resolve({ decision });
      }
    };
    setCurrentPrompt(prompt);
  });
}

// Keyboard: the main button takes focus (Enter answers yes / next) and Esc
// answers no / stop, so nobody has to tab across the whole page to reply.
function useAgentKeyboard(
  container: React.RefObject<HTMLDivElement | null>,
  active: boolean,
  onEscape: () => void,
  // Tours sit over open modals: Esc closes only the tour (caught first, and
  // marked handled so the modal underneath stays open).
  ownsEscape = false
) {
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement as HTMLElement | null;
    container.current
      ?.querySelector<HTMLElement>('[data-agent-primary]')
      ?.focus({ preventScroll: true });
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (ownsEscape) {
        event.preventDefault();
        event.stopPropagation();
      }
      onEscapeRef.current();
    }
    window.addEventListener('keydown', handleKeyDown, ownsEscape);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, ownsEscape);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [active, container, ownsEscape]);
}

function PermissionPromptLayer() {
  const prompt = useSyncExternalStore(
    (listener) => {
      promptListeners.add(listener);
      return () => promptListeners.delete(listener);
    },
    () => currentPrompt
  );
  const promptRef = useRef<HTMLDivElement>(null);
  useAgentKeyboard(promptRef, Boolean(prompt), () => prompt?.finish('deny'));
  if (!prompt) return null;
  return createPortal(
    <div
      ref={promptRef}
      {...{ [WEBSITE_AGENT_UI_ATTRIBUTE]: '' }}
      role="alertdialog"
      aria-live="polite"
      className={css`
        position: fixed;
        z-index: 2147483002;
        left: 50%;
        bottom: ${GUTTER * 2}px;
        @media (max-width: ${mobileMaxWidth}) {
          /* Clear of the phone's bottom navigation bar. */
          bottom: calc(7.5rem + env(safe-area-inset-bottom, 0px));
        }
        transform: translateX(-50%);
        width: min(420px, calc(100vw - ${GUTTER * 2}px));
        padding: 1.3rem 1.4rem;
        border-radius: ${borderRadius};
        background: #fff;
        color: ${Color.black()};
        border: 2px solid ${Color.logoBlue(0.25)};
        box-shadow: 0 16px 40px rgba(15, 23, 42, 0.32);
        font-size: 1.5rem;
        line-height: 1.45;
        animation: ${appear} 0.2s ease-out;
      `}
    >
      {prompt.purchase ? (
        <PurchaseSummary
          assistant={prompt.assistant}
          purchase={prompt.purchase}
        />
      ) : (
        <AssistantLine assistant={prompt.assistant}>
          {renderCaption(prompt.summary)}
        </AssistantLine>
      )}
      {prompt.details && !prompt.purchase ? (
        <div
          className={css`
            margin-top: 0.8rem;
            max-height: 30vh;
            overflow-y: auto;
            padding: 0.8rem 1rem;
            border-radius: ${borderRadius};
            background: ${Color.logoBlue(0.05)};
            border: 1px solid ${Color.logoBlue(0.15)};
            font-size: 1.3rem;
            line-height: 1.5;
            white-space: pre-wrap;
            color: ${Color.darkerGray()};
          `}
        >
          {prompt.details}
        </div>
      ) : null}
      <div
        className={css`
          display: flex;
          justify-content: flex-end;
          gap: 0.6rem;
          margin-top: 1rem;
        `}
      >
        <SpotlightButton
          label="No thanks"
          onClick={() => prompt.finish('deny')}
        />
        <SpotlightButton
          primary
          label={prompt.confirmLabel || 'Yes, go ahead!'}
          onClick={() => prompt.finish('allow')}
        />
      </div>
    </div>,
    document.body
  );
}

function SpotlightLayer() {
  const spotlight = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current
  );
  const location = useLocation();
  const route = `${location.pathname}${location.search}`;
  const [rect, setRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const tour = spotlight?.tour;
  // A walkthrough step waits for the user: Next is focused, Esc stops. A
  // guided tour owns Esc so closing it never closes the modal underneath.
  useAgentKeyboard(
    cardRef,
    Boolean((spotlight?.waitForUser && rect) || tour),
    () => spotlight?.finish('ended'),
    Boolean(tour)
  );
  const [cardHeight, setCardHeight] = useState(120);
  // Measured after every render (the caption decides the height); the
  // equality check stops it from looping.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const height = cardRef.current?.offsetHeight;
    if (height && height !== cardHeight) setCardHeight(height);
  });

  // Moving to another page ends a spotlight on this one. Legacy spotlights
  // (highlight, wait_for_user walkthroughs) watch the literal pathname. A
  // guide spotlight stays when the page only rewrites its own address
  // (`/build` → the member's last tab).
  const shownPathRef = useRef(location.pathname);
  useEffect(() => {
    const from = shownPathRef.current;
    shownPathRef.current = location.pathname;
    if (from === location.pathname || !current || current.tour) return;
    if (
      current.guideTarget &&
      isSameGuideTourRoute(from, location.pathname)
    ) {
      return;
    }
    current.finish('navigated');
  }, [location.pathname]);
  useEffect(
    () => () => {
      if (current && !current.tour) current.finish('navigated');
    },
    []
  );

  // Guided tours watch the whole route (path + query, normalized): their own
  // moves pass, browser Back onto another stop jumps there, and anything else
  // (another page, a closed panel) ends the tour, even mid-wait.
  useEffect(() => {
    reconcileGuideTourRoute(route);
  }, [route]);

  // Each new tour step brings Next / Done under the keyboard (after a modal
  // that just opened has taken its own first focus).
  useEffect(() => {
    if (!tour || spotlight?.tourMoving) return;
    const timer = window.setTimeout(() => {
      cardRef.current
        ?.querySelector<HTMLElement>('[data-agent-primary]')
        ?.focus({ preventScroll: true });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [spotlight, tour]);

  useLayoutEffect(() => {
    if (!spotlight) return setRect(null);
    let frame = 0;
    let lookups = 0;
    let watched: Element | null = null;
    // A page that just opened can still jump to its top or grow while it
    // loads, leaving the anchor off screen: bring it back, until the member
    // scrolls themselves.
    const settleUntil = Date.now() + SPOTLIGHT_SETTLE_MS;
    let offScreenSince = 0;
    let memberScrolled = false;
    const noteMemberScroll = () => {
      memberScrolled = true;
    };
    function keepAnchorOnScreen(box: DOMRect) {
      if (!spotlight!.guideTarget || memberScrolled) return;
      const now = Date.now();
      if (now > settleUntil) return;
      const middle = box.top + box.height / 2;
      if (
        middle > SPOTLIGHT_EDGE &&
        middle < window.innerHeight - SPOTLIGHT_EDGE
      ) {
        offScreenSince = 0;
        return;
      }
      offScreenSince ||= now;
      if (now - offScreenSince < SPOTLIGHT_OFF_SCREEN_MS) return;
      offScreenSince = 0;
      releaseScrollAnchorTopPin();
      spotlight!.element!.scrollIntoView({ block: 'center' });
    }
    function watch(element: Element | null) {
      if (watched === element) return;
      watched?.removeEventListener('click', handleClick, true);
      watched = element;
      // Tapping the anchor of a tour step is part of the tour, not an exit.
      if (!spotlight!.tour) {
        watched?.addEventListener('click', handleClick, true);
      }
    }
    function track() {
      // Still the anchor only while connected AND still carrying its
      // data-twinkle-guide value (a tab switch can move the value to another
      // button and leave this one on the page).
      if (
        !isGuideTargetElementCurrent(spotlight!.element, spotlight!.guideTarget)
      ) {
        // The page redrew it: follow the same element (same label/guide
        // target, nearest place) instead of dropping the step.
        const isTour = Boolean(spotlight!.tour);
        // Tours look again a few times a second (a modal opening, a tab
        // switching, a slow page) rather than on every frame.
        const candidate =
          isTour && lookups++ % 15 !== 0
            ? null
            : spotlight!.guideTarget
              ? findGuideSpotlightTargetElement(spotlight!.guideTarget)
              : spotlight!.ref
                ? findWebsiteAgentElement(spotlight!.ref)
                : null;
        // A tour never rings an anchor something sits on top of (a card or
        // dialog opened over it); it rings it once that closes.
        const found =
          candidate && isTour && isCoveredOnScreen(candidate) ? null : candidate;
        if (!found) {
          if (!isTour) {
            spotlight!.finish('navigated');
            return;
          }
          // Mid-move a tour keeps its last ring; otherwise the caption waits
          // at the bottom of the screen until the anchor shows up.
          if (!spotlight!.tourMoving) setRect(null);
          frame = requestAnimationFrame(track);
          return;
        }
        spotlight!.element = found;
        watch(found);
        if (isTour && !spotlight!.tourMoving) {
          found.scrollIntoView({ block: 'center', behavior: 'smooth' });
          avoidDockCoveringTarget(
            found,
            spotlight!,
            () => current !== spotlight || Boolean(spotlight?.tour?.closed)
          );
        }
      }
      const next = spotlight!.element!.getBoundingClientRect();
      if (!spotlight!.tourMoving) keepAnchorOnScreen(next);
      setRect((previous) =>
        previous &&
        previous.top === next.top &&
        previous.left === next.left &&
        previous.width === next.width &&
        previous.height === next.height
          ? previous
          : next
      );
      frame = requestAnimationFrame(track);
    }
    function handleClick() {
      spotlight!.finish('clicked');
    }
    watch(spotlight.element);
    let outsideTimer = 0;
    let outsideAttached = false;
    function handleOutsidePointer(event: PointerEvent) {
      const targetNode = event.target as Node | null;
      if (!targetNode) return;
      if (cardRef.current?.contains(targetNode)) return;
      if (spotlight!.element?.contains(targetNode)) return;
      // Clicking the floating companion window, Peek Pill, or Quick Ask never kills the tour
      if (
        targetNode instanceof Element &&
        targetNode.closest(
          '[data-assistant-dock="true"], [data-assistant-peek-pill], [data-quick-ask-window="true"]'
        )
      ) {
        return;
      }
      spotlight!.finish('dismissed');
    }
    // Tours never end on a tap elsewhere: members click around inside the
    // modal (Forge, Satchel, Auction House) while stepping through.
    if (spotlight.dismissOnOutsideClick && !spotlight.tour) {
      outsideTimer = window.setTimeout(() => {
        outsideAttached = true;
        document.addEventListener('pointerdown', handleOutsidePointer, true);
      }, 250);
    }
    for (const type of MEMBER_SCROLL_EVENTS) {
      window.addEventListener(type, noteMemberScroll, { passive: true });
    }
    track();
    // A spotlight nobody waits on fades after a minute (or its own time);
    // a guided tour stays until the member finishes or closes it.
    const timer =
      spotlight.waitForUser || spotlight.tour
        ? undefined
        : setTimeout(
            () => spotlight.finish('dismissed'),
            spotlight.autoDismissMs ?? 60_000
          );
    return () => {
      cancelAnimationFrame(frame);
      cancelPendingScrollSettle(spotlight);
      for (const type of MEMBER_SCROLL_EVENTS) {
        window.removeEventListener(type, noteMemberScroll);
      }
      clearTimeout(timer);
      window.clearTimeout(outsideTimer);
      if (outsideAttached) {
        document.removeEventListener('pointerdown', handleOutsidePointer, true);
      }
      watch(null);
    };
  }, [spotlight]);

  const dockLayoutRevision = useSyncExternalStore(
    subscribeAssistantDockLayout,
    getAssistantDockLayoutRevision
  );
  const rectRef = useRef<DOMRect | null>(null);
  rectRef.current = rect;
  const hasRect = Boolean(rect);
  const spotIndex = useMemo(() => {
    const visibleDockRect =
      dockLayoutRevision >= 0 ? getVisibleAssistantDockRect() : null;
    return spotlight?.element && hasRect && rectRef.current
      ? chooseCardSpot({
          rect: rectRef.current,
          cardHeight,
          target: spotlight.element,
          dockRect: visibleDockRect
        })
      : 0;
  }, [spotlight, cardHeight, hasRect, dockLayoutRevision]);

  if (!spotlight || (!rect && !tour)) return null;
  const pad = SPOTLIGHT_PAD;
  const cardSpot = rect
    ? resolveCardSpot({ rect, cardHeight, spotIndex })
    : null;
  const accent =
    spotlight.assistant === 'Ciel' ? Color.pink() : Color.logoBlue();

  return createPortal(
    <div {...{ [WEBSITE_AGENT_UI_ATTRIBUTE]: '' }}>
      {rect ? (
        <GuideSpotlightRing
          data-twinkle-spotlight-ring={spotlight.guideTarget || 'agent'}
          box={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2
          }}
          guide={spotlight.assistant === 'Ciel' ? 'ciel' : 'zero'}
          moving={spotlight.tourMoving}
          className={css`
            z-index: ${RING_Z_INDEX};
          `}
        />
      ) : null}
      <div
        ref={cardRef}
        role="dialog"
        aria-live="polite"
        aria-label={tour ? guideTourStepLabel(tour.state) : undefined}
        data-twinkle-guide-tour-card={tour ? '' : undefined}
        style={
          cardSpot ? { left: cardSpot.left, top: cardSpot.top } : undefined
        }
        className={css`
          position: fixed;
          z-index: ${CARD_Z_INDEX};
          width: min(${CARD_WIDTH}px, calc(100vw - ${GUTTER * 2}px));
          padding: 1.1rem 1.2rem;
          border-radius: ${borderRadius};
          background: #fff;
          color: ${Color.black()};
          box-shadow: 0 12px 32px rgba(15, 23, 42, 0.28);
          font-size: 1.5rem;
          line-height: 1.45;
          animation: ${appear} 0.2s ease-out;
          ${tour ? 'transition: top 0.25s ease, left 0.25s ease;' : ''}
          ${cardSpot
            ? ''
            : `
              left: 50%;
              bottom: ${GUTTER * 2}px;
              transform: translateX(-50%);
              @media (max-width: ${mobileMaxWidth}) {
                bottom: calc(7.5rem + env(safe-area-inset-bottom, 0px));
              }
            `}
        `}
      >
        {tour ? (
          <TourCardHeader
            tour={tour}
            accent={accent}
            onClose={() => spotlight.finish('ended')}
          />
        ) : null}
        <div
          key={tour ? tour.state.index : undefined}
          className={css`
            transition: opacity 0.18s ease;
            ${tour ? `animation: ${appear} 0.22s ease-out;` : ''}
          `}
          style={spotlight.tourMoving ? { opacity: 0.45 } : undefined}
        >
          <AssistantLine assistant={spotlight.assistant}>
            {renderCaption(spotlight.caption)}
          </AssistantLine>
          {tour && !rect && !spotlight.tourMoving ? (
            <div
              className={css`
                margin-top: 0.5rem;
                font-size: 1.2rem;
                color: ${Color.darkerGray()};
              `}
            >
              I can’t spot that on this screen right now. Next still works.
            </div>
          ) : null}
        </div>
        <div
          className={css`
            display: flex;
            justify-content: flex-end;
            gap: 0.6rem;
            margin-top: 0.9rem;
          `}
        >
          {tour ? (
            <>
              {tour.state.index > 0 ? (
                <SpotlightButton
                  label="Back"
                  disabled={spotlight.tourMoving}
                  onClick={() => void moveGuideTour(tour, 'back')}
                />
              ) : null}
              <SpotlightButton
                primary
                label={guideTourPrimaryLabel(tour.state)}
                disabled={spotlight.tourMoving}
                onClick={() => void moveGuideTour(tour, 'next')}
              />
            </>
          ) : spotlight.waitForUser ? (
            <>
              <SpotlightButton
                label="Stop"
                onClick={() => spotlight.finish('ended')}
              />
              <SpotlightButton
                primary
                label="Next"
                onClick={() => spotlight.finish('next')}
              />
            </>
          ) : (
            <SpotlightButton
              primary
              label="Got it"
              onClick={() => spotlight.finish('dismissed')}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

// Spotlights and guided tours sit above every modal in the stack (Twinkle
// Trade's Forge, Satchel and Auction House included: modals top out at
// Z_INDEX.modalMax) yet cleanly below the floating Zero/Ciel dock, so the dock
// stays undimmed and tappable beside both guided tours and highlight
// walkthroughs. The ring never takes clicks; only the caption card does.
const RING_Z_INDEX = 2147482990;
const CARD_Z_INDEX = 2147482991;

// "Step 2 of 4" with progress dots, and a quiet close button.
function TourCardHeader({
  tour,
  accent,
  onClose
}: {
  tour: GuideTour;
  accent: string;
  onClose: () => void;
}) {
  const { index, steps } = tour.state;
  return (
    <div
      className={css`
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
        margin: -0.2rem -0.3rem 0.7rem 0;
      `}
    >
      <div
        className={css`
          display: inline-flex;
          align-items: center;
          gap: 0.6rem;
          padding: 0.2rem 0.7rem;
          border-radius: 999px;
          background: ${Color.logoBlue(0.08)};
          font-size: 1.15rem;
          font-weight: 700;
          color: ${Color.darkerGray()};
          font-variant-numeric: tabular-nums;
        `}
      >
        <span>{guideTourStepLabel(tour.state)}</span>
        <span
          aria-hidden="true"
          className={css`
            display: inline-flex;
            gap: 0.3rem;
          `}
        >
          {steps.map((step, stepIndex) => (
            <span
              key={`${step.target}-${stepIndex}`}
              className={css`
                width: ${stepIndex === index ? '1.4rem' : '0.6rem'};
                height: 0.6rem;
                border-radius: 999px;
                background: ${stepIndex <= index
                  ? accent
                  : Color.lighterGray()};
                transition:
                  width 0.2s ease,
                  background 0.2s ease;
              `}
            />
          ))}
        </span>
      </div>
      <button
        type="button"
        aria-label="Close tour"
        onClick={onClose}
        className={css`
          width: 2.6rem;
          height: 2.6rem;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: none;
          border-radius: 999px;
          background: transparent;
          color: ${Color.gray()};
          font-size: 1.8rem;
          line-height: 1;
          cursor: pointer;
          &:hover {
            background: ${Color.logoBlue(0.08)};
            color: ${Color.darkerGray()};
          }
        `}
      >
        ×
      </button>
    </div>
  );
}

// The assistant speaking: their picture and name beside what they say, so a
// prompt reads as a friend asking rather than a system warning.
function AssistantLine({
  assistant,
  children
}: {
  assistant: 'Zero' | 'Ciel' | null;
  children: React.ReactNode;
}) {
  return (
    <div
      className={css`
        display: flex;
        gap: 0.8rem;
        align-items: flex-start;
      `}
    >
      <AssistantFace assistant={assistant} size="3.4rem" />
      <div>
        {assistant ? (
          <div
            className={css`
              font-weight: 800;
              font-size: 1.3rem;
              color: ${Color.logoBlue()};
            `}
          >
            {assistant}
          </div>
        ) : null}
        <div>{children}</div>
      </div>
    </div>
  );
}

// Captions are plain sentences; **bold** is the one emphasis kept.
// The purchase card's body: what is bought and for what, then the price
// against the member's Coins. Plain text throughout (no **bold** parsing):
// names inside it are members' own words.
function PurchaseSummary({
  assistant,
  purchase
}: {
  assistant: 'Zero' | 'Ciel' | null;
  purchase: WebsiteAgentPurchase;
}) {
  const coins = (value: number) => value.toLocaleString('en-US');
  const rows: Array<[string, string, boolean?]> = [
    ['Price', `${coins(purchase.price)} Coins`, true],
    ['You have', `${coins(purchase.balance)} Coins`],
    ['Left after', `${coins(purchase.left)} Coins`]
  ];
  return (
    <div>
      <div
        className={css`
          display: flex;
          align-items: center;
          gap: 0.6rem;
        `}
      >
        <AssistantFace assistant={assistant} size="2.6rem" />
        <div
          className={css`
            font-size: 1.2rem;
            font-weight: 700;
            color: ${Color.darkerGray()};
          `}
        >
          {assistant ? `${assistant} wants to make a purchase` : 'Purchase'}
        </div>
      </div>
      <div
        className={css`
          margin-top: 0.8rem;
          font-size: 1.6rem;
          font-weight: 800;
          line-height: 1.35;
          overflow-wrap: anywhere;
          color: ${Color.black()};
        `}
      >
        {purchase.headline}
      </div>
      <dl
        className={css`
          margin: 0.9rem 0 0;
          padding: 0.7rem 1rem;
          border-radius: ${borderRadius};
          background: ${Color.logoBlue(0.05)};
          border: 1px solid ${Color.logoBlue(0.15)};
          display: grid;
          grid-template-columns: auto 1fr;
          row-gap: 0.3rem;
          column-gap: 1rem;
          font-size: 1.35rem;
        `}
      >
        {rows.map(([label, value, strong]) => (
          <React.Fragment key={label}>
            <dt
              className={css`
                color: ${Color.darkerGray()};
              `}
            >
              {label}
            </dt>
            <dd
              className={css`
                margin: 0;
                text-align: right;
                font-variant-numeric: tabular-nums;
                font-weight: ${strong ? 800 : 600};
                color: ${strong ? Color.black() : Color.darkerGray()};
              `}
            >
              {value}
            </dd>
          </React.Fragment>
        ))}
      </dl>
      {purchase.note ? (
        <div
          className={css`
            margin-top: 0.6rem;
            font-size: 1.25rem;
            color: ${Color.darkerGray()};
          `}
        >
          {purchase.note}
        </div>
      ) : null}
    </div>
  );
}

function renderCaption(caption: string) {
  return caption
    .split(/\*\*(.+?)\*\*/g)
    .map((part, index) =>
      index % 2 === 1 ? <strong key={index}>{part}</strong> : part
    );
}

function SpotlightButton({
  label,
  primary,
  disabled,
  onClick
}: {
  label: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      {...(primary ? { 'data-agent-primary': '' } : {})}
      className={css`
        border-radius: 999px;
        padding: 0.5rem 1.1rem;
        font-size: 1.35rem;
        font-weight: 700;
        cursor: pointer;
        border: 1px solid ${primary ? Color.logoBlue() : Color.lighterGray()};
        background: ${primary ? Color.logoBlue() : '#fff'};
        color: ${primary ? '#fff' : Color.darkerGray()};
        transition:
          filter 0.15s ease,
          opacity 0.15s ease;
        &:hover {
          filter: brightness(0.95);
        }
        &:disabled {
          cursor: progress;
          opacity: 0.6;
        }
      `}
    >
      {label}
    </button>
  );
}
