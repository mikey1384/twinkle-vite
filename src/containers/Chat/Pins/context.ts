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
  historyView: { current: ChatPinHistoryView | null };
}

export const ChatPinsContext = createContext<ChatPinsController | null>(null);
export const useChatPins = () => useContext(ChatPinsContext);
