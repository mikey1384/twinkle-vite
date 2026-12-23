import { createContext, useContext } from 'react';
import type { ChatPinHistory, ChatPinSnapshot } from '~/helpers/chatPins';

/**
 * Hooks the message list registers so the pin controller can keep the
 * user's scroll position steady: the controller captures the visible anchor
 * immediately before it commits a changed window (pagination or an in-place
 * refresh), never when the request started.
 */
export interface ChatPinHistoryView {
  captureScrollAnchor: () => void;
  /**
   * The live list does not show this message, because newer ones from the
   * game are not all loaded yet. It opens in its own window instead.
   */
  isHeldBack: (messageId: number) => boolean;
}

/**
 * A jump that already reaches the newest messages hands off to the live
 * list; the list reveals (scrolls to and focuses) this message once it is
 * rendered, then clears the request by key.
 */
export interface ChatPinLiveReveal {
  messageId: number;
  key: number;
}

/**
 * A game chat shows older messages that live in another table. Opening one of
 * them shows that part of the history on its own. `before` is the server's
 * cursor for the page that holds it. Null is the newest page.
 */
export interface PlayerHistoryFocus {
  messageId: number;
  before: string | null;
  key: number;
}

export interface ChatPinsController {
  snapshot: ChatPinSnapshot | null;
  loading: boolean;
  loadingMore: boolean;
  savingId: number | null;
  error: string;
  dialogShown: boolean;
  history: ChatPinHistory | null;
  historyLoading: boolean;
  highlightId: number;
  showDialog: () => void;
  hideDialog: () => void;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  setPin: (messageId: number, pinned: boolean) => Promise<void>;
  jump: (messageId: number) => Promise<void>;
  loadHistory: (direction: 'older' | 'newer') => Promise<void>;
  leaveHistory: () => void;
  returnToLive: () => void;
  liveReveal: ChatPinLiveReveal | null;
  clearLiveReveal: (key: number) => void;
  playerHistory: PlayerHistoryFocus | null;
  openPlayerHistory: (messageId: number, before: string | null) => void;
  historyView: { current: ChatPinHistoryView | null };
}

export const ChatPinsContext = createContext<ChatPinsController | null>(null);
export const useChatPins = () => useContext(ChatPinsContext);
