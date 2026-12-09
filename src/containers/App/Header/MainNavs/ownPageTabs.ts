// Pages that open in their own nav tab and can be pinned (Grammarbles 10-07,
// Daily Reflection 10-12, Arena), and the dismissal bookkeeping shared with
// the dynamic content/profile tabs.

export interface OwnPageTab {
  to: string;
  icon: string;
  label: string;
}

export const OWN_PAGE_TABS: OwnPageTab[] = [
  { to: '/grammarbles', icon: 'spell-check', label: 'Grammarbles' },
  { to: '/arena', icon: 'trophy', label: 'Arena' },
  { to: '/daily-reflection', icon: 'lightbulb', label: 'Daily Reflection' }
];

export function getDynamicTabDismissalKey(
  userId: number | string | null | undefined,
  to: string
) {
  return `${userId || 'guest'}::${to}`;
}

export function isDynamicTabTargetDismissed({
  dismissedKey,
  userId,
  target
}: {
  dismissedKey: string | null;
  userId: number | string | null | undefined;
  target?: string | null;
}) {
  return !!target && dismissedKey === getDynamicTabDismissalKey(userId, target);
}

export function getOwnPageTab(target?: string | null): OwnPageTab | null {
  if (!target) return null;
  return OWN_PAGE_TABS.find((page) => page.to === target) || null;
}

// Closing an own-page tab while its page is open: remember it, so the
// auto-open effect does not put it straight back. null when nothing needs
// remembering (another tab, or the page isn't open).
export function getOwnPageTabDismissalKey({
  removedTo,
  pathname,
  userId
}: {
  removedTo?: string | null;
  pathname: string;
  userId: number | string | null | undefined;
}): string | null {
  if (!removedTo || removedTo !== pathname || !getOwnPageTab(removedTo)) {
    return null;
  }
  return getDynamicTabDismissalKey(userId, removedTo);
}

// What the auto-open effect does on this pathname. A closed tab stays closed
// while its page stays open; leaving the page (or opening a different own
// page) forgets the dismissal, so the tab comes back the next time the page
// is opened.
export function resolveOwnPageTabVisit({
  pathname,
  userId,
  dismissedKey
}: {
  pathname: string;
  userId: number | string | null | undefined;
  dismissedKey: string | null;
}): { ownPage: OwnPageTab | null; dismissedKey: string | null; open: boolean } {
  const ownPage = getOwnPageTab(pathname);
  if (!ownPage) return { ownPage: null, dismissedKey: null, open: false };
  if (
    isDynamicTabTargetDismissed({ dismissedKey, userId, target: ownPage.to })
  ) {
    return { ownPage, dismissedKey, open: false };
  }
  return { ownPage, dismissedKey: null, open: true };
}
