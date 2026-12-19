export type WorldBoardGameKind = 'chess' | 'omok';

export type WorldModalRequest =
  | { type: 'chess-puzzles' }
  | { type: 'wordle' }
  | {
      type: 'open-board-game';
      game: WorldBoardGameKind;
      channelId?: number;
      pathId?: number;
      partnerId?: number;
      partnerUsername?: string;
    };

export type WorldModalRequestHandler = (
  request: WorldModalRequest
) => boolean | void;

export function createWorldModalBridge() {
  const listeners = new Set<WorldModalRequestHandler>();

  return {
    subscribe(handler: WorldModalRequestHandler) {
      listeners.add(handler);
      return () => {
        listeners.delete(handler);
      };
    },
    dispatch(request: WorldModalRequest): boolean {
      if (listeners.size === 0) return false;
      let handled = false;
      for (const listener of Array.from(listeners)) {
        const result = listener(request);
        if (result !== false) {
          handled = true;
        }
      }
      return handled;
    },
    hasListener() {
      return listeners.size > 0;
    },
    listenerCount() {
      return listeners.size;
    },
    reset() {
      listeners.clear();
    }
  };
}

export const worldModalBridge = createWorldModalBridge();

export function subscribeWorldModalRequests(handler: WorldModalRequestHandler) {
  return worldModalBridge.subscribe(handler);
}

export function dispatchWorldModalRequest(request: WorldModalRequest): boolean {
  return worldModalBridge.dispatch(request);
}

export function hasWorldModalRequestListener(): boolean {
  return worldModalBridge.hasListener();
}
