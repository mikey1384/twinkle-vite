export const EXPLORE_TABS = [
  { key: 'discover', path: '/explore', label: 'Discover' },
  { key: 'ai-cards', path: '/ai-cards', label: 'AI Cards' },
  { key: 'subjects', path: '/subjects', label: 'Subjects' },
  { key: 'videos', path: '/videos', label: 'Videos' },
  { key: 'links', path: '/links', label: 'Links' },
  { key: 'reflections', path: '/reflections', label: 'Reflections' }
] as const;

export function getExploreSubpage(location: string) {
  const path = location.split(/[?#]/, 1)[0].replace(/\/$/, '');
  return EXPLORE_TABS.find((tab) => tab.key !== 'discover' && tab.path === path);
}
