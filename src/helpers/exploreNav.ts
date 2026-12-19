export const EXPLORE_TABS = [
  {
    key: 'discover',
    path: '/explore',
    label: 'Discover',
    icon: 'compass'
  },
  {
    key: 'newspaper',
    path: '/newspaper',
    label: 'Newspaper',
    icon: 'newspaper'
  },
  {
    key: 'ai-cards',
    path: '/ai-cards',
    label: 'AI Cards',
    icon: 'sparkles'
  },
  {
    key: 'trade',
    path: '/trade',
    label: 'Trade',
    icon: 'exchange-alt'
  },
  {
    key: 'subjects',
    path: '/subjects',
    label: 'Subjects',
    icon: 'comments'
  },
  {
    key: 'videos',
    path: '/videos',
    label: 'Videos',
    icon: 'film'
  },
  {
    key: 'links',
    path: '/links',
    label: 'Links',
    icon: 'link'
  },
  {
    key: 'reflections',
    path: '/reflections',
    label: 'Reflections',
    icon: 'book-open'
  }
] as const;

export type ExploreCategory = (typeof EXPLORE_TABS)[number]['key'];

export function isExploreCategoryPath(path: string) {
  const clean = String(path || '')
    .split(/[?#]/, 1)[0]
    .replace(/\/$/, '');
  if (clean === '/newspaper' || /^\/newspaper\/\d+$/.test(clean)) return true;
  return EXPLORE_TABS.some((tab) => tab.path === clean);
}

export function getExploreSubpage(location: string) {
  const path = String(location || '')
    .split(/[?#]/, 1)[0]
    .replace(/\/$/, '');
  if (path === '/newspaper' || /^\/newspaper\/\d+$/.test(path)) {
    return EXPLORE_TABS.find((tab) => tab.key === 'newspaper');
  }
  return EXPLORE_TABS.find(
    (tab) => tab.key !== 'discover' && tab.path === path
  );
}
