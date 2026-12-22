export const PEER_VOICE_POS_STORAGE_KEY = 'twinkle_peer_voice_pos_v1';
export const PEER_VOICE_DRAG_THRESHOLD_PX = 6;
export const PEER_VOICE_EDGE_MARGIN_PX = 8;

export interface PeerVoiceOffset {
  x: number;
  y: number;
}

export interface PeerVoiceViewportBounds {
  viewportWidth: number;
  viewportHeight: number;
  safeAreaTop: number;
  appShellTopOffset: number;
  defaultLeft: number;
  defaultTop: number;
  cardWidth: number;
  cardHeight: number;
  margin?: number;
}

export function clampPeerVoiceOffset(
  offset: PeerVoiceOffset,
  bounds: PeerVoiceViewportBounds
): PeerVoiceOffset {
  const margin = bounds.margin ?? PEER_VOICE_EDGE_MARGIN_PX;
  const viewportWidth = Math.max(0, Number(bounds.viewportWidth) || 0);
  const viewportHeight = Math.max(0, Number(bounds.viewportHeight) || 0);
  const safeAreaTop = Math.max(0, Number(bounds.safeAreaTop) || 0);
  const appShellTopOffset = Math.max(0, Number(bounds.appShellTopOffset) || 0);
  const cardWidth = Math.max(0, Number(bounds.cardWidth) || 0);
  const cardHeight = Math.max(0, Number(bounds.cardHeight) || 0);
  const defaultLeft = Number(bounds.defaultLeft) || 0;
  const defaultTop = Number(bounds.defaultTop) || 0;

  const minLeft = margin;
  const maxLeft = Math.max(minLeft, viewportWidth - margin - cardWidth);
  const minTop = appShellTopOffset + safeAreaTop + margin;
  const maxTop = Math.max(minTop, viewportHeight - margin - cardHeight);

  const desiredLeft = defaultLeft + (Number(offset.x) || 0);
  const desiredTop = defaultTop + (Number(offset.y) || 0);

  const clampedLeft = Math.min(maxLeft, Math.max(minLeft, desiredLeft));
  const clampedTop = Math.min(maxTop, Math.max(minTop, desiredTop));

  return {
    x: Math.round(clampedLeft - defaultLeft),
    y: Math.round(clampedTop - defaultTop)
  };
}

export function hasExceededDragThreshold(
  dx: number,
  dy: number,
  thresholdPx = PEER_VOICE_DRAG_THRESHOLD_PX
): boolean {
  return Math.hypot(dx, dy) >= thresholdPx;
}

export function loadPersistedPeerVoiceOffset(
  storage?: Pick<Storage, 'getItem'> | null
): PeerVoiceOffset | null {
  try {
    const store =
      storage ??
      (typeof window !== 'undefined' ? window.sessionStorage : null);
    if (!store) return null;
    const raw = store.getItem(PEER_VOICE_POS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const x = Number(parsed?.x);
    const y = Number(parsed?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: Math.round(x), y: Math.round(y) };
  } catch {
    return null;
  }
}

export function savePersistedPeerVoiceOffset(
  offset: PeerVoiceOffset,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store =
      storage ??
      (typeof window !== 'undefined' ? window.sessionStorage : null);
    if (!store) return;
    store.setItem(
      PEER_VOICE_POS_STORAGE_KEY,
      JSON.stringify({
        x: Math.round(Number(offset.x) || 0),
        y: Math.round(Number(offset.y) || 0)
      })
    );
  } catch {
    // sessionStorage can be blocked in private browsing; keep in-memory state
  }
}
