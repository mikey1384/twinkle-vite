export const TOUCH_TILT_DRAG_THRESHOLD_PX = 8;
export const TOUCH_TILT_CLICK_SUPPRESS_WINDOW_MS = 450;
export const TOUCH_TILT_MOUSE_IGNORE_WINDOW_MS = 700;
export const TOUCH_TILT_INTERACTIVE_SELECTOR =
  'a, button, [data-feed-card-interactive="true"]';

export const ED2_MAX_ROTATE_X = 14;
export const ED2_MAX_ROTATE_Y = 16;
export const ED2_COMMON_MAX_ROTATE_X = 12;
export const ED2_COMMON_MAX_ROTATE_Y = 14;

export const CLASSIC_MAX_ROTATE_X = 15;
export const CLASSIC_MAX_ROTATE_Y = 15;
export const CLASSIC_TOUCH_SCALE = 1.05;
export const CLASSIC_ROTATE_X_FACTOR = -0.05;
export const CLASSIC_ROTATE_Y_FACTOR = 0.1;

export interface CardRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface NormalizedCardPoint {
  px: number;
  py: number;
  normX: number;
  normY: number;
  width: number;
  height: number;
}

export interface Ed2TiltTarget {
  targetRx: number;
  targetRy: number;
  targetLift: number;
  targetScale: number;
}

export interface ClassicTouchTilt {
  rotateX: number;
  rotateY: number;
  scale: number;
}

export interface ClassicGlossyVars {
  gradPos: string;
  sprkPos: string;
  sprkOpc: string;
}

export interface TouchTiltGestureState {
  activePointerId: number | null;
  startX: number;
  startY: number;
  dragged: boolean;
  suppressClickUntil: number;
  ignoreMouseUntil: number;
}

export interface PointerEventLike {
  pointerType?: string;
}

export interface ClickEventLike {
  detail: number;
  target?: EventTarget | null;
  currentTarget?: {
    contains?: (node: Node | null) => boolean;
  } | null;
  nativeEvent?: Event | { pointerType?: string };
  preventDefault: () => void;
  stopPropagation: () => void;
}

export interface GesturePointerHandlers<TEvent extends PointerEventLike> {
  onPointerDown?: (event: TEvent) => void;
  onPointerMove?: (event: TEvent) => void;
  onPointerUp?: (event: TEvent) => void;
  onPointerCancel?: (event: TEvent) => void;
  onLostPointerCapture?: (event: TEvent) => void;
}

export function isTouchOrPenPointer(pointerType?: string | null): boolean {
  return pointerType === 'touch' || pointerType === 'pen';
}

export function isInteractiveCardTarget(
  target: { closest?: (selector: string) => unknown } | null | undefined
): boolean {
  return Boolean(target?.closest?.(TOUCH_TILT_INTERACTIVE_SELECTOR));
}

export function shouldSuppressClickForPointerEndType(
  eventType: string
): boolean {
  return eventType !== 'pointercancel';
}

export function isKeyboardActivatedClick({
  detail,
  pointerType
}: {
  detail: number;
  pointerType?: string | null;
}): boolean {
  return detail === 0 && !isTouchOrPenPointer(pointerType);
}

export function hasExceededTouchDragThreshold(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  thresholdPx = TOUCH_TILT_DRAG_THRESHOLD_PX
): boolean {
  return Math.hypot(currentX - startX, currentY - startY) >= thresholdPx;
}

export function computeNormalizedCardPoint(
  clientX: number,
  clientY: number,
  rect: CardRectLike
): NormalizedCardPoint | null {
  const { left, top, width, height } = rect;
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    !Number.isFinite(left) ||
    !Number.isFinite(top) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }

  const px = Math.max(0, Math.min(width, clientX - left));
  const py = Math.max(0, Math.min(height, clientY - top));
  const normX = (px / width) * 2 - 1;
  const normY = (py / height) * 2 - 1;

  return { px, py, normX, normY, width, height };
}

export function computeEd2TiltTarget({
  normX,
  normY,
  hasTiltCraft
}: {
  normX: number;
  normY: number;
  hasTiltCraft: boolean;
}): Ed2TiltTarget {
  const clampedX = Math.max(-1, Math.min(1, normX));
  const clampedY = Math.max(-1, Math.min(1, normY));
  const maxX = hasTiltCraft ? ED2_MAX_ROTATE_X : ED2_COMMON_MAX_ROTATE_X;
  const maxY = hasTiltCraft ? ED2_MAX_ROTATE_Y : ED2_COMMON_MAX_ROTATE_Y;

  return {
    targetRx: -clampedY * maxX,
    targetRy: clampedX * maxY,
    targetLift: -4,
    targetScale: hasTiltCraft ? 1.035 : 1.01
  };
}

export function computeClassicTouchTilt({
  normX,
  normY
}: {
  normX: number;
  normY: number;
}): ClassicTouchTilt {
  const clampedX = Math.max(-1, Math.min(1, normX));
  const clampedY = Math.max(-1, Math.min(1, normY));

  return {
    rotateX: -clampedY * CLASSIC_MAX_ROTATE_X,
    rotateY: clampedX * CLASSIC_MAX_ROTATE_Y,
    scale: CLASSIC_TOUCH_SCALE
  };
}

export function computeClassicGlossyVars({
  px,
  py,
  width,
  height
}: {
  px: number;
  py: number;
  width: number;
  height: number;
}): ClassicGlossyVars {
  const percentageX = 50 - (px / width) * 100;
  const percentageY = 50 - (py / height) * 100;
  const gradPos = `${(50 + (percentageX - 50) / 3).toFixed(1)}% ${(
    50 +
    (percentageY - 50) / 2
  ).toFixed(1)}%`;
  const sprkPos = `${(50 + (percentageX - 50) / 15).toFixed(1)}% ${(
    50 +
    (percentageY - 50) / 15
  ).toFixed(1)}%`;
  const pa = 50 - px + (50 - py);
  const pOpc = Math.min(1, (20 + Math.abs(pa) * 1.5) / 100);

  return {
    gradPos,
    sprkPos,
    sprkOpc: pOpc.toFixed(2)
  };
}

export function createTouchTiltGestureState(): TouchTiltGestureState {
  return {
    activePointerId: null,
    startX: 0,
    startY: 0,
    dragged: false,
    suppressClickUntil: 0,
    ignoreMouseUntil: 0
  };
}

export function beginTouchTilt(
  state: TouchTiltGestureState,
  {
    pointerId,
    clientX,
    clientY,
    isPrimary = false
  }: {
    pointerId: number;
    clientX: number;
    clientY: number;
    isPrimary?: boolean;
  }
): { started: boolean } {
  if (
    state.activePointerId !== null &&
    state.activePointerId !== pointerId &&
    !isPrimary
  ) {
    return { started: false };
  }
  state.activePointerId = pointerId;
  state.startX = clientX;
  state.startY = clientY;
  state.dragged = false;
  state.suppressClickUntil = 0;
  return { started: true };
}

export function moveTouchTilt(
  state: TouchTiltGestureState,
  {
    pointerId,
    clientX,
    clientY,
    thresholdPx = TOUCH_TILT_DRAG_THRESHOLD_PX
  }: {
    pointerId: number;
    clientX: number;
    clientY: number;
    thresholdPx?: number;
  }
): { active: boolean; dragged: boolean } {
  if (state.activePointerId === null || state.activePointerId !== pointerId) {
    return { active: false, dragged: state.dragged };
  }
  if (
    !state.dragged &&
    hasExceededTouchDragThreshold(
      state.startX,
      state.startY,
      clientX,
      clientY,
      thresholdPx
    )
  ) {
    state.dragged = true;
  }
  return { active: true, dragged: state.dragged };
}

export function endTouchTilt(
  state: TouchTiltGestureState,
  {
    pointerId,
    now,
    suppressClick = true,
    suppressWindowMs = TOUCH_TILT_CLICK_SUPPRESS_WINDOW_MS,
    mouseIgnoreWindowMs = TOUCH_TILT_MOUSE_IGNORE_WINDOW_MS
  }: {
    pointerId: number;
    now: number;
    suppressClick?: boolean;
    suppressWindowMs?: number;
    mouseIgnoreWindowMs?: number;
  }
): { ended: boolean; wasDragged: boolean } {
  if (state.activePointerId === null || state.activePointerId !== pointerId) {
    return { ended: false, wasDragged: false };
  }
  const wasDragged = state.dragged;
  state.activePointerId = null;
  state.dragged = false;
  state.suppressClickUntil =
    wasDragged && suppressClick ? now + suppressWindowMs : 0;
  state.ignoreMouseUntil = now + mouseIgnoreWindowMs;
  return { ended: true, wasDragged };
}

export function shouldIgnoreCompatibilityMouseEvent(
  state: TouchTiltGestureState,
  now: number
): boolean {
  if (state.activePointerId !== null) {
    return true;
  }
  if (state.ignoreMouseUntil <= 0) {
    return false;
  }
  if (now <= state.ignoreMouseUntil) {
    return true;
  }
  state.ignoreMouseUntil = 0;
  return false;
}

export function clearCompatibilityMouseIgnore(
  state: TouchTiltGestureState
): void {
  state.ignoreMouseUntil = 0;
}

export function markTouchMouseIgnore(
  state: TouchTiltGestureState,
  now: number,
  mouseIgnoreWindowMs = TOUCH_TILT_MOUSE_IGNORE_WINDOW_MS
): void {
  state.ignoreMouseUntil = Math.max(
    state.ignoreMouseUntil,
    now + mouseIgnoreWindowMs
  );
}

export function clearPendingTouchClickSuppression(
  state: TouchTiltGestureState
): void {
  state.suppressClickUntil = 0;
}

export function shouldSuppressTouchTiltClick(
  state: TouchTiltGestureState,
  now: number
): boolean {
  if (state.suppressClickUntil <= 0) {
    return false;
  }
  const suppressed = now <= state.suppressClickUntil;
  state.suppressClickUntil = 0;
  return suppressed;
}

export function resetTouchTiltGesture(state: TouchTiltGestureState): void {
  state.activePointerId = null;
  state.startX = 0;
  state.startY = 0;
  state.dragged = false;
  state.suppressClickUntil = 0;
  state.ignoreMouseUntil = 0;
}

export function composeTouchTiltCardHandlers<
  TPointerEvent extends PointerEventLike,
  TClickEvent extends ClickEventLike
>({
  gestureProps,
  onTouchPointerDown,
  onTouchPointerMove,
  onTouchPointerUp,
  onTouchPointerCancel,
  onTouchLostPointerCapture,
  onMousePointerActivity,
  onClearPendingClickSuppression,
  shouldSuppressClick
}: {
  gestureProps: GesturePointerHandlers<TPointerEvent>;
  onTouchPointerDown?: (event: TPointerEvent) => void;
  onTouchPointerMove?: (event: TPointerEvent) => void;
  onTouchPointerUp?: (event: TPointerEvent) => void;
  onTouchPointerCancel?: (event: TPointerEvent) => void;
  onTouchLostPointerCapture?: (event: TPointerEvent) => void;
  onMousePointerActivity?: () => void;
  onClearPendingClickSuppression?: () => void;
  shouldSuppressClick?: () => boolean;
}) {
  return {
    onPointerDown: (event: TPointerEvent) => {
      if (event.pointerType === 'mouse') {
        onMousePointerActivity?.();
      }
      onTouchPointerDown?.(event);
      if (!isTouchOrPenPointer(event.pointerType)) {
        gestureProps.onPointerDown?.(event);
      }
    },
    onPointerMove: (event: TPointerEvent) => {
      if (isTouchOrPenPointer(event.pointerType)) {
        onTouchPointerMove?.(event);
        return;
      }
      if (event.pointerType === 'mouse') {
        onMousePointerActivity?.();
      }
      gestureProps.onPointerMove?.(event);
    },
    onPointerUp: (event: TPointerEvent) => {
      onTouchPointerUp?.(event);
      if (!isTouchOrPenPointer(event.pointerType)) {
        gestureProps.onPointerUp?.(event);
      }
    },
    onPointerCancel: (event: TPointerEvent) => {
      onTouchPointerCancel?.(event);
      if (!isTouchOrPenPointer(event.pointerType)) {
        gestureProps.onPointerCancel?.(event);
      }
    },
    onLostPointerCapture: (event: TPointerEvent) => {
      onTouchLostPointerCapture?.(event);
      gestureProps.onLostPointerCapture?.(event);
    },
    onClickCapture: (event: TClickEvent) => {
      if (
        event.target &&
        event.currentTarget?.contains &&
        !event.currentTarget.contains(event.target as Node)
      ) {
        return;
      }
      const nativePointerType =
        event.nativeEvent && 'pointerType' in event.nativeEvent
          ? String(event.nativeEvent.pointerType || '')
          : undefined;
      if (nativePointerType === 'mouse') {
        onMousePointerActivity?.();
        onClearPendingClickSuppression?.();
        return;
      }
      if (
        isKeyboardActivatedClick({
          detail: event.detail,
          pointerType: nativePointerType
        })
      ) {
        return;
      }
      if (shouldSuppressClick?.()) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
  };
}
