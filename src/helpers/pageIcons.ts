import { EXPLORE_TABS } from './exploreNav';

// The icon of a content page in the nav, by the first part of its address. An
// Explore section and the pages inside it look like that section does on the
// Explore page, so a pinned Trade never looks like chat.
const icons: Record<string, string> = {
  ...Object.fromEntries(EXPLORE_TABS.map((tab) => [tab.path.slice(1), tab.icon])),
  // its Explore icon is the Chat tab's, right beside it in the nav
  subjects: 'bolt',
  'daily-reflections': 'book-open',
  // cards, not Explore's sparkles: in the nav a spark means Lumine
  'ai-cards': 'cards-blank',
  'ai-card-summons': 'cards-blank',
  'ai-stories': 'book-open',
  playlists: 'film',
  pictures: 'image',
  moments: 'star',
  comments: 'comment-alt',
  // the Missions tab's own flag
  missions: 'tasks',
  'mission-passes': 'check-circle',
  'daily-rewards': 'check-circle',
  'achievement-unlocks': 'trophy',
  bounties: 'trophy',
  'shared-prompts': 'share',
  management: 'user-group-crown'
};

export function iconForContentNav(nav: string) {
  return Object.hasOwn(icons, nav) ? icons[nav] : 'clone';
}

// A saved tab keeps the icon it was pinned with; a content page's follows the
// list above instead, so tabs pinned earlier are right too.
export function iconForSavedTab({ to, icon }: { to: string; icon: string }) {
  const nav = to.split(/[/?#]/)[1] || '';
  return Object.hasOwn(icons, nav) ? icons[nav] : icon;
}
