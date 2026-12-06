import type { ActiveLabContext, ConceptLabCommandData } from './conceptLab';

type Listener = () => void;
type CommandListener = (command: ConceptLabCommandData) => void;

const attachedByChannel = new Map<number, ActiveLabContext>();
const liveStateByKey = new Map<string, ActiveLabContext>();
const composerFocusCallbacks = new Map<number, () => void>();
const storeListeners = new Set<Listener>();
const commandListeners = new Set<CommandListener>();
const handledCommandKeys = new Set<string>();

function emitStore() {
  storeListeners.forEach((listener) => listener());
}

export function subscribeConceptLabStore(listener: Listener): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

export function getAttachedConceptLab(channelId: number): ActiveLabContext | null {
  if (!(channelId > 0)) return null;
  return attachedByChannel.get(channelId) ?? null;
}

export function attachConceptLabToComposer(
  channelId: number,
  context: ActiveLabContext
) {
  if (!(channelId > 0)) return;
  attachedByChannel.set(channelId, context);
  emitStore();
  const focusFn = composerFocusCallbacks.get(channelId);
  if (focusFn) {
    setTimeout(() => focusFn(), 0);
  }
}

export function clearAttachedConceptLab(channelId: number) {
  if (!attachedByChannel.has(channelId)) return;
  attachedByChannel.delete(channelId);
  emitStore();
}

export function registerComposerFocusCallback(
  channelId: number,
  fn: () => void
): () => void {
  if (!(channelId > 0)) return () => {};
  composerFocusCallbacks.set(channelId, fn);
  return () => {
    if (composerFocusCallbacks.get(channelId) === fn) {
      composerFocusCallbacks.delete(channelId);
    }
  };
}

const MAX_LIVE_STATES = 32;

export function setLiveConceptLabState(
  labKey: string,
  context: ActiveLabContext
) {
  if (!labKey) return;
  liveStateByKey.delete(labKey);
  liveStateByKey.set(labKey, context);
  while (liveStateByKey.size > MAX_LIVE_STATES) {
    const oldest = liveStateByKey.keys().next().value;
    if (oldest === undefined) break;
    liveStateByKey.delete(oldest);
  }
  // If this exact lab is currently attached to any channel composer, keep its
  // pill summary & live state automatically fresh as the kid keeps playing!
  let updated = false;
  attachedByChannel.forEach((existing, chId) => {
    if (
      (context.labId && existing.labId === context.labId) ||
      (!context.labId && existing.title === context.title)
    ) {
      attachedByChannel.set(chId, context);
      updated = true;
    }
  });
  if (updated) {
    emitStore();
  }
}

export function getLiveConceptLabState(labKey: string): ActiveLabContext | null {
  return liveStateByKey.get(labKey) ?? null;
}

export function subscribeConceptLabCommands(
  listener: CommandListener
): () => void {
  commandListeners.add(listener);
  return () => {
    commandListeners.delete(listener);
  };
}

export function dispatchConceptLabCommand(
  command: ConceptLabCommandData,
  dedupeKey?: string
) {
  if (dedupeKey) {
    if (handledCommandKeys.has(dedupeKey)) return;
    handledCommandKeys.add(dedupeKey);
    if (handledCommandKeys.size > 200) {
      const oldest = handledCommandKeys.values().next().value;
      if (oldest) handledCommandKeys.delete(oldest);
    }
  }
  commandListeners.forEach((listener) => {
    try {
      listener(command);
    } catch {
      // ignore listener errors
    }
  });
}

export function resetConceptLabStore() {
  attachedByChannel.clear();
  liveStateByKey.clear();
  composerFocusCallbacks.clear();
  handledCommandKeys.clear();
  emitStore();
}

export const resetConceptLabStoreForTest = resetConceptLabStore;
