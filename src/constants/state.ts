import type { WritingActivity } from '~/helpers/hooks/useWritingProvenance';

export interface FullTextSectionState {
  contentRevision: string;
  isExpanded: boolean;
}

export interface FullTextStates {
  [key: string]: {
    [section: string]: FullTextSectionState;
  };
}

export interface RichTextHeightState {
  contentRevision: string;
  height: number;
}

export const fullTextStates: FullTextStates = {};
export const userIdRef: Record<string, any> = { current: null };
export const inputStates: Record<string, {
  text: string;
  writingActivity?: WritingActivity;
}> = {};
export const editFormTextStates: Record<string, any> = {};
export const placeholderHeights: Record<string, number> = {};
export const richTextHeights: Record<
  string,
  Record<string, RichTextHeightState>
> = {};
export const scrollPositions: Record<string, number> = {};
export const currentTimes: Record<string, number> = {};
export const isRewardCollected: Record<string, boolean> = {};
export const MessageHeights: Record<string, any> = {};
export const vocabScrollHeight: Record<string, number> = { current: 0 };
export const aiCardScrollHeight: Record<string, number> = { current: 0 };
export const aiCardFeedHeight: Record<string, number> = { current: 0 };
export const vocabFeedHeight: Record<string, number> = { current: 0 };
export const vocabContainerRef: Record<string, any> = { current: null };
export const audioRef: {
  player: HTMLAudioElement | null;
  key: string;
  // Async audio producers may install a player only while this intent is current.
  intentId: number;
} = {
  player: null,
  key: '',
  intentId: 0
};

export function claimAudioIntent() {
  audioRef.intentId += 1;
  return audioRef.intentId;
}

export function isCurrentAudioIntent(intentId: number) {
  return audioRef.intentId === intentId;
}

export const mergeStates: Record<
  string,
  {
    inProgress: boolean;
    progress: number;
    stage: string;
    completedTimestamp: number;
  }
> = {};

export const translationStates: Record<
  string,
  {
    inProgress: boolean;
    audioProgress: number;
    audioStage: string;
    translationProgress: number;
    translationStage: string;
    completedTimestamp: number;
    current?: number;
    total?: number;
    warning?: string;
  }
> = {};

export const subtitleVideoPlayer: {
  instance: any;
  isReady: boolean;
  lastAccessed: number;
} = {
  instance: null,
  isReady: false,
  lastAccessed: 0
};

export const subtitlesState: {
  segments: Array<{
    index: number;
    start: number;
    end: number;
    text: string;
  }>;
  editingTimes: Record<string, string>;
  lastEdited: number;
  videoId: string | null;
} = {
  segments: [],
  editingTimes: {},
  lastEdited: 0,
  videoId: null
};
