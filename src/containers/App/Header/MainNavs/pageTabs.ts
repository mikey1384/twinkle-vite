import { matchPath } from 'react-router-dom';
import { getExploreSubpage } from '~/helpers/exploreNav';
import type { CustomNavTab, NavDraftState } from '~/helpers/navTabOrder';
import type { OwnPageTab } from './ownPageTabs';

export const contentLabels: Record<string, string> = {
  comments: 'Comment',
  links: 'Link',
  missions: 'Mission',
  playlists: 'Playlist',
  subjects: 'Subject',
  videos: 'Video',
  'ai-cards': 'AI Card',
  'ai-card-summons': 'AI Card Summon',
  'ai-stories': 'AI Story',
  'daily-reflections': 'Daily Reflection',
  'mission-passes': 'Mission Pass',
  'achievement-unlocks': 'Achievement',
  bounties: 'Bounty',
  'daily-rewards': 'Daily Goal',
  'shared-prompts': 'Shared Prompt',
  moments: 'Spotlight Moment',
  management: 'Management'
};

export function getBuildAppIdFromTabTarget(to: string) {
  const pathname = String(to || '').split(/[?#]/)[0];
  const match = matchPath({ path: '/app/:buildId/*', end: true }, pathname);
  const rawBuildId = String(match?.params.buildId || '').trim();
  if (!/^\d+$/.test(rawBuildId)) return null;
  const buildId = Number(rawBuildId);
  return Number.isSafeInteger(buildId) && buildId > 0 ? rawBuildId : null;
}

export function iconForContentNav(nav: string) {
  return nav === 'management'
    ? 'user-group-crown'
    : nav === 'videos' || nav === 'playlists'
      ? 'film'
      : nav === 'ai-cards' || nav === 'ai-card-summons'
        ? 'cards-blank'
        : nav === 'ai-stories'
          ? 'book-open'
          : nav === 'links'
            ? 'book'
            : nav === 'subjects'
              ? 'bolt'
              : nav === 'missions'
                ? 'clipboard-check'
                : nav === 'achievement-unlocks' || nav === 'bounties'
                  ? 'trophy'
                  : nav === 'mission-passes'
                    ? 'check-circle'
                    : nav === 'daily-rewards'
                      ? 'check-circle'
                      : nav === 'daily-reflections' || nav === 'reflections'
                        ? 'pencil-alt'
                        : nav === 'shared-prompts'
                          ? 'share'
                          : 'comment-alt';
}

// The dynamic tab and the title button use the same set of content pages.
// Explore filters are transient, while a dated paper or a detail view keeps
// its exact destination, including the query string.
const contentPaths = [
  '/ai-card-summons/:id',
  '/ai-cards/:id',
  '/ai-stories/:id',
  '/subjects/:id',
  '/playlists/:id',
  '/videos/:id',
  '/videos/:id/questions',
  '/links/:id',
  '/comments/:id',
  '/daily-reflections/:id',
  '/mission-passes/:id',
  '/achievement-unlocks/:id',
  '/pictures/:id',
  '/bounties/:id',
  '/daily-rewards/:id',
  '/shared-prompts/:id',
  '/moments/:id'
];

export function getContentPage(
  pathname: string,
  search: string,
  managementLevel: number | null | undefined
) {
  const nav = pathname.split('/')[1];
  const category = getExploreSubpage(pathname);
  if (
    !category &&
    !(nav === 'management' && Number(managementLevel) > 0) &&
    !contentPaths.some((path) => matchPath(path, pathname))
  )
    return null;
  const datedPaper =
    category?.key === 'newspaper' && /^\/newspaper\/\d+$/.test(pathname);
  return {
    nav,
    to: category && !datedPaper ? category.path : pathname + search
  };
}

export function getContentTab(
  { nav, to }: { nav: string; to: string },
  pageTitle?: string
): OwnPageTab {
  return {
    to,
    icon: iconForContentNav(nav),
    label: (
      getExploreSubpage(to)?.label ||
      pageTitle ||
      contentLabels[nav] ||
      'Page'
    ).trim()
  };
}

export function getProfileTab(pathname: string): OwnPageTab | null {
  if (!matchPath('/users/:userId/*', pathname)) return null;
  return {
    to: pathname,
    icon: 'user',
    label: pathname.split('/')[2] || 'Profile'
  };
}

export function getBuildTab({
  to,
  kind,
  label
}: {
  to: string;
  kind: 'workspace' | 'app';
  label: string;
}): OwnPageTab {
  return { to, icon: kind === 'workspace' ? 'wrench' : 'rocket-launch', label };
}

// Apps have one live tab per build. All other page tabs are URL-specific.
export function findPageTab(tabs: CustomNavTab[], to: string) {
  const appId = getBuildAppIdFromTabTarget(to);
  return tabs.find(
    (tab) =>
      tab.to === to || (appId && getBuildAppIdFromTabTarget(tab.to) === appId)
  );
}

export function getPagePinState(
  to: string,
  accepted: CustomNavTab[],
  draft: NavDraftState | null
) {
  const pinned = !!findPageTab(accepted, to)?.pinned;
  return {
    pinned,
    pending: !!draft && pinned !== !!findPageTab(draft.customTabs, to)?.pinned
  };
}

export function pinsDiffer(
  accepted: CustomNavTab[],
  requested: CustomNavTab[]
) {
  const ids = new Set(
    accepted.filter((tab) => tab.pinned).map((tab) => tab.id)
  );
  return (
    ids.size !== requested.length || requested.some((tab) => !ids.has(tab.id))
  );
}
