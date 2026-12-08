// Karma Store upgrade feedback (Wave 2, 12-09). Pure helpers so the panel's
// transition rules can be tested without rendering.

export interface KarmaPanelSnapshot {
  // the item's own "not unlocked yet" flag (ItemPanel's `locked` prop)
  notUnlocked: boolean;
  level: number;
}

export type KarmaUpgradeKind = 'unlocked' | 'upgraded' | 'max';

export interface KarmaUpgradeCelebration {
  kind: KarmaUpgradeKind;
  level: number;
  label: string;
}

export const CELEBRATION_MS = 1400;
export const BAR_FILL_HOLD_MS = 280;
export const BAR_EASE_TRANSITION = 'width 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
// How long after pressing Unlock/Upgrade a state change still counts as that
// purchase (a slow request); later changes, such as the account loading,
// never celebrate.
export const UPGRADE_REQUEST_WINDOW_MS = 30000;

export function detectKarmaUpgrade({
  prev,
  next,
  isLeveled,
  maxLvl
}: {
  prev: KarmaPanelSnapshot;
  next: KarmaPanelSnapshot;
  isLeveled?: boolean;
  maxLvl?: number;
}): KarmaUpgradeCelebration | null {
  const unlockedNow = prev.notUnlocked && !next.notUnlocked;
  const leveledUp = Boolean(isLeveled) && next.level > prev.level;
  if (!unlockedNow && !leveledUp) return null;
  if (isLeveled && maxLvl && next.level >= maxLvl) {
    return { kind: 'max', level: next.level, label: '✨ Max Level Reached!' };
  }
  if (unlockedNow) {
    return { kind: 'unlocked', level: next.level, label: '✨ Unlocked!' };
  }
  return {
    kind: 'upgraded',
    level: next.level,
    label: `✨ Upgraded to Level ${next.level}!`
  };
}

// The progress bar keeps showing after an upgrade only while there is a next
// tier; that is when it plays the fill-and-reset.
export function celebrationKeepsProgressBar({
  kind,
  isLeveled,
  level,
  maxLvl
}: {
  kind: KarmaUpgradeKind;
  isLeveled?: boolean;
  level: number;
  maxLvl?: number;
}) {
  return kind !== 'max' && Boolean(isLeveled) && level < (maxLvl || 0);
}

export function upgradeWasRequested(
  requestedAt: number | null,
  now: number
): boolean {
  return (
    typeof requestedAt === 'number' &&
    now - requestedAt >= 0 &&
    now - requestedAt <= UPGRADE_REQUEST_WINDOW_MS
  );
}

// Every leveled store item swaps its whole body for <MaxLevelItemInfo> (its
// own emblem and title) at max level, so the panel header must not render
// too.
export function shouldShowItemHeader({
  itemName,
  locked,
  hideHeaderWhenUnlocked,
  isLeveled,
  currentLvl,
  maxLvl,
  hasMaxLevelBody
}: {
  itemName?: string;
  locked: boolean;
  hideHeaderWhenUnlocked?: boolean;
  isLeveled?: boolean;
  currentLvl?: number;
  maxLvl?: number;
  hasMaxLevelBody: boolean;
}) {
  if (!itemName) return false;
  const atMaxLevel =
    Boolean(isLeveled) && !locked && (currentLvl || 0) >= (maxLvl || 0);
  if (atMaxLevel && hasMaxLevelBody) return false;
  return locked || !hideHeaderWhenUnlocked;
}
