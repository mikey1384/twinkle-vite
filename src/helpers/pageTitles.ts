import { SITE_NAME } from '../constants/siteBrand';

const contentTitles = new Map([
  ['comments', 'Comment'],
  ['links', 'Link'],
  ['missions', 'Mission'],
  ['playlists', 'Playlist'],
  ['subjects', 'Subject'],
  ['videos', 'Video'],
  ['ai-cards', 'AI Card'],
  ['ai-stories', 'AI Story'],
  ['ai-card-summons', 'AI Card Summon'],
  ['daily-reflections', 'Daily Reflection'],
  ['mission-passes', 'Mission Pass'],
  ['achievement-unlocks', 'Achievement'],
  ['pictures', 'Picture'],
  ['bounties', 'Bounty'],
  ['bridge-steps', 'Bridge Step'],
  ['arena-challenges', 'Arena Challenge'],
  ['domain-launches', 'Live Domain'],
  ['moments', 'Spotlight Moment'],
  ['daily-rewards', 'Daily Goal'],
  ['shared-prompts', 'Shared Prompt']
]);

const sectionTitles = new Map([
  ['achievements', 'Achievements'],
  ['ai-cards', 'Explore AI Cards'],
  ['ai-stories', 'AI Stories'],
  ['app', 'Build App'],
  ['app-capture', 'Build App'],
  ['apprentice', "Mikey's Apprentice"],
  ['arena', 'Arena'],
  ['bridge', 'Bridge Builder Check-in'],
  ['bridge-builder', 'Bridge Builder'],
  ['build', 'Build'],
  ['chat', 'Chat'],
  ['cli', 'Connect Lumine'],
  ['daily-reflection', 'Daily Reflection'],
  ['earn', 'Earn'],
  // a parent's Arena exam report (confirm page from the parent email)
  ['exam-report', 'Arena Exam Report'],
  ['explore', 'Explore'],
  ['hagwon-ask', 'Ask the Branch'],
  ['hagwon-check', 'Student Check'],
  ['friends', 'Friends'],
  ['magazine', 'Twinkle World'],
  ['grammarbles', 'Grammarbles'],
  ['groups', 'Groups'],
  ['join', 'Class Codes'],
  ['learn', 'Learn'],
  ['links', 'Links'],
  ['management', 'Management'],
  ['missions', 'Missions'],
  ['my-classes', 'Class Codes'],
  ['newspaper', 'Twinkle Newspaper'],
  ['playlists', 'Playlists'],
  ['privacy', 'Privacy'],
  ['prompts', 'Prompts'],
  ['reflections', 'Daily Reflections'],
  ['reset', 'Reset Password'],
  ['settings', 'Settings'],
  ['mcp', 'Lumine Connections'], ['auth', 'Sign In'], ['lumine-app', 'Lumine Sign In'],
  ['showcase', 'Showcase'], ['domain', 'Domain'], ['domains', 'Domains'],
  ['guide', '트윈클 사용 설명서'],
  ['parents', 'Parents'], ['parent', 'Parents'], ['billing', 'Billing'],
  ['lumine-pass', 'Twinkle Family Membership'], ['pass', 'Twinkle Family Membership'],
  ['made', 'Made with Lumine'],
  ['term-pass', 'Hagwon Branch'], ['wand', 'Open Wand'],
  ['signup', 'Guardian Consent'],
  // a parent approving an app's secret keys (link from the parent email)
  ['app-secrets', 'App Secrets Approval'],
  ['sponsor', 'Sponsor'],
  ['subjects', 'Subjects'],
  ['teachers', 'Class Codes'],
  ['trade', 'Twinkle Trade'],
  ['users', 'Users'],
  ['verify', 'Email Verification'],
  ['videos', 'Videos']
]);

// Shared by browser-tab fallbacks and analytics. Keep report titles stable:
// content IDs, usernames, tokens and arbitrary URL slugs are not page names.
// Pages may still set richer browser-tab titles once their content loads.
export function getBasePageTitle(pathname: string): string {
  const [section = '', subsection = '', leaf = ''] = pathname
    .split(/[?#]/, 1)[0]
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.toLowerCase());

  if (section === 'achievements' && subsection === 'bridge-builder') {
    return `Bridge Builder | ${SITE_NAME}`;
  }

  if (section === 'build' && /^\d+$/.test(subsection) && leaf === 'analytics') {
    return `App Analytics | ${SITE_NAME}`;
  }

  const title =
    (subsection ? contentTitles.get(section) : undefined) ||
    sectionTitles.get(section) ||
    contentTitles.get(section);

  return title ? `${title} | ${SITE_NAME}` : SITE_NAME;
}
