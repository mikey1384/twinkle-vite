// A settled grant (Distill, Forge craft) returns the member's canonical
// Satchel snapshot. An open Satchel applies it at once instead of waiting
// for its socket-triggered re-read.
type SatchelSnapshotListener = (snapshot: Record<string, unknown>) => void;

const listeners = new Set<SatchelSnapshotListener>();

export function publishSatchelSnapshot(snapshot: unknown) {
  if (
    !snapshot ||
    typeof snapshot !== 'object' ||
    Array.isArray(snapshot) ||
    !Array.isArray((snapshot as { items?: unknown }).items)
  ) {
    return false;
  }
  for (const listener of Array.from(listeners)) {
    try {
      listener(snapshot as Record<string, unknown>);
    } catch (error) {
      console.error(error);
    }
  }
  return true;
}

export function subscribeSatchelSnapshot(listener: SatchelSnapshotListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
