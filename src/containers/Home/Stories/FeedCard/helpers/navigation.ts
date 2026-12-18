import { mobileMaxWidth } from '~/constants/css';

export function getHomeFeedContentPath({
  contentId,
  contentType,
  rootType,
  dayIndex,
  deepPath
}: {
  contentId: number;
  contentType: string;
  rootType?: string;
  dayIndex?: number | null;
  deepPath?: string | null;
}) {
  // a Bridge Builder step milestone opens its own page (comments, recommend,
  // reward live there); the page links to the crew
  if (contentType === 'meetupQuestStep') return `/bridge-steps/${contentId}`;
  if (contentType === 'arenaChallenge') return `/arena-challenges/${contentId}`;
  if (contentType === 'domainLaunch') return `/domain-launches/${contentId}`;
  if (contentType === 'spotlightMoment') return `/moments/${contentId}`;
  if (contentType === 'newspaperEdition') {
    if (
      typeof deepPath === 'string' &&
      deepPath.startsWith('/') &&
      !deepPath.startsWith('//')
    ) {
      return deepPath;
    }
    if (typeof dayIndex === 'number' && Number.isFinite(dayIndex)) {
      return `/newspaper/${dayIndex}`;
    }
    return '/newspaper';
  }
  if (contentType === 'url') return `/links/${contentId}`;
  if (contentType === 'aiStory') return `/ai-stories/${contentId}`;
  if (contentType === 'aiCard') return `/ai-card-summons/${contentId}`;
  if (contentType === 'build') return `/app/${contentId}`;
  if (contentType === 'pass') {
    return rootType === 'achievement'
      ? `/achievement-unlocks/${contentId}`
      : `/mission-passes/${contentId}`;
  }
  if (contentType === 'bounty') return `/bounties/${contentId}`;
  if (contentType === 'xpChange') return `/daily-rewards/${contentId}`;
  if (contentType === 'sharedTopic') return `/shared-prompts/${contentId}`;
  if (contentType === 'dailyReflection') {
    return `/daily-reflections/${contentId}`;
  }
  return `/${contentType}s/${contentId}`;
}

export function normalizeRootType(rootType?: string) {
  return rootType === 'missionPass' || rootType === 'achievementPass'
    ? 'pass'
    : rootType || '';
}

const nestedInteractiveSelector = [
  'a[href]',
  'button',
  'input',
  'textarea',
  'select',
  'summary',
  'details',
  'video',
  'audio',
  'iframe',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="tab"]',
  '[role="textbox"]',
  '[contenteditable="true"]',
  '[data-feed-card-interactive="true"]',
  '.compact-comment-embed__username',
  '[tabindex]:not([tabindex="-1"])'
].join(',');

export function shouldSkipFeedCardNavigation({
  currentTarget,
  defaultPrevented,
  target
}: {
  currentTarget: HTMLElement;
  defaultPrevented: boolean;
  target: EventTarget | null;
}) {
  if (defaultPrevented) return true;
  const targetElement =
    target instanceof Element
      ? target
      : target instanceof Node
        ? target.parentElement
        : null;
  if (!targetElement) return false;
  // A target outside the card's own DOM reached its React handler through
  // a portal (a dropdown menu such as an app card's Share menu, a modal):
  // that tap belongs to the portaled control, never to the card.
  if (!currentTarget.contains(targetElement)) return true;

  const buildEmbedWrapper = targetElement.closest(
    '.home-feed-card__rich-embed-internal--build'
  );
  if (buildEmbedWrapper && currentTarget.contains(buildEmbedWrapper)) {
    const embedContent = buildEmbedWrapper.firstElementChild;
    if (embedContent && embedContent.contains(targetElement)) {
      return true;
    }
  }

  const nestedInteractiveElement = targetElement.closest(
    nestedInteractiveSelector
  );
  return Boolean(
    nestedInteractiveElement &&
    nestedInteractiveElement !== currentTarget &&
    currentTarget.contains(nestedInteractiveElement)
  );
}

export function shouldUseExplicitFeedCardNavigation() {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }

  return window.matchMedia(
    `(hover: none), (pointer: coarse), (max-width: ${mobileMaxWidth})`
  ).matches;
}
