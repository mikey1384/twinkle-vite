export type KeepAlivePreviewBootStatus =
  | 'unreported'
  | 'loading'
  | 'ready'
  | 'failed';

export interface KeepAliveSessionHealthSnapshot {
  loaded: boolean;
  previewBootStatus: KeepAlivePreviewBootStatus;
}

// A backgrounded keep-alive runtime session should stay warm ONLY if its build
// metadata loaded AND its preview iframe has not failed or stalled mid-boot.
// 'unreported' preserves backwards compatibility for empty builds or stubbed
// hosts that only report metadata load.
export function shouldKeepInactiveRuntimeSession(
  session: KeepAliveSessionHealthSnapshot
): boolean {
  if (!session.loaded) return false;
  return (
    session.previewBootStatus !== 'loading' &&
    session.previewBootStatus !== 'failed'
  );
}

// When returning to a tab whose preview iframe previously failed to boot,
// replace the session so the app mounts fresh instead of pinning a dead frame.
export function shouldResetReturningRuntimeSession(
  session: KeepAliveSessionHealthSnapshot
): boolean {
  return session.previewBootStatus === 'failed';
}
