export type ComposerLayoutMode = 'inline' | 'stacked';

export interface ComposerActionCountInput {
  aiInputDisabled: boolean;
  hasWordleButton: boolean;
  isAIChannel: boolean;
  isRightButtonsShown: boolean;
  isTradeButtonShown: boolean;
  isTwoPeopleChannel: number | boolean;
  legacyTopicButtonShown: boolean;
  showStopButton: boolean;
  topicId?: number | null;
}

export const STACKED_COMPOSER_ACTION_THRESHOLD = 3;

// Counts deterministic composer actions visible on mobile (excluding Send/Stop
// and the async sponsored-help Wand, which only appears in non-AI DMs that
// already have 4+ actions and always stack).
export function getComposerActionCount({
  aiInputDisabled,
  hasWordleButton,
  isAIChannel,
  isRightButtonsShown,
  isTradeButtonShown,
  isTwoPeopleChannel,
  legacyTopicButtonShown,
  showStopButton,
  topicId
}: ComposerActionCountInput): number {
  const twoPeople = Boolean(isTwoPeopleChannel);
  let leftCount = 0;

  if (!isAIChannel) {
    if (twoPeople) {
      leftCount += 2; // Chess + Omok
    } else if (hasWordleButton) {
      leftCount += 1; // Wordle
    }
    if (topicId && legacyTopicButtonShown) {
      leftCount += 1; // Reply to featured topic
    }
  }

  let rightCount = 0;
  if (!aiInputDisabled && isRightButtonsShown && !showStopButton) {
    rightCount += 1; // Upload
    if (!isAIChannel) {
      rightCount += 1; // Attach video
      if (twoPeople && isTradeButtonShown) {
        rightCount += 1; // Coins / Trade
      }
    }
  }

  return leftCount + rightCount;
}

export function getComposerLayout(actionCount: number): ComposerLayoutMode {
  return actionCount >= STACKED_COMPOSER_ACTION_THRESHOLD
    ? 'stacked'
    : 'inline';
}
