export type ComposerLayoutMode = 'inline' | 'stacked';

export interface ComposerActionCountInput {
  aiInputDisabled: boolean;
  hasAskLumineToggle?: boolean;
  hasVideoButton?: boolean;
  hasWandButton?: boolean;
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

// Counts composer actions visible on mobile (excluding Send/Stop). When the
// Open Wand button is shown in a non-AI group chat (Wand + Upload + Video = 3),
// mobile cleanly stacks the action row under the full-width input box.
export function getComposerActionCount({
  aiInputDisabled,
  hasAskLumineToggle = false,
  hasVideoButton = true,
  hasWandButton = false,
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
      if (hasVideoButton) {
        rightCount += 1; // Attach video
      }
      if (hasAskLumineToggle) {
        rightCount += 1; // One-message Ask Lumine switch
      }
      if (hasWandButton) {
        rightCount += 1; // Open Wand card
      }
      if (twoPeople && isTradeButtonShown) {
        rightCount += 1; // Coins / Trade
      }
    }
  }

  return leftCount + rightCount;
}

// The Ask Lumine switch is wide (it has a label), so on mobile it always takes
// the second row and leaves the full width for typing.
export function getComposerLayout(
  actionCount: number,
  hasAskLumineToggle = false
): ComposerLayoutMode {
  return hasAskLumineToggle || actionCount >= STACKED_COMPOSER_ACTION_THRESHOLD
    ? 'stacked'
    : 'inline';
}
