import {
  readCampaign,
  campaignFields,
  type Campaign
} from './analyticsCampaign';

export { readCampaign, campaignFields };

export function withSanitizedUtms(
  pageLocation: string,
  campaign: Pick<Campaign, 'utm_source' | 'utm_medium' | 'utm_campaign'>
): string {
  if (!pageLocation || !campaign.utm_source) return pageLocation;
  const params = new URLSearchParams();
  params.set('utm_source', campaign.utm_source);
  if (campaign.utm_medium) params.set('utm_medium', campaign.utm_medium);
  if (campaign.utm_campaign) params.set('utm_campaign', campaign.utm_campaign);
  const query = params.toString();
  return query ? `${pageLocation}?${query}` : pageLocation;
}

const detailGroups = new Map([
  ['subjects', 'subject'],
  ['videos', 'video'],
  ['links', 'link'],
  ['app', 'app'],
  ['users', 'profile'],
  ['wand', 'wand'],
  ...[
    'comments',
    'ai-stories',
    'pictures',
    'bounties',
    'bridge-steps',
    'ai-cards',
    'daily-reflections',
    'mission-passes',
    'achievement-unlocks',
    'daily-rewards',
    'arena-challenges',
    'domain-launches',
    'moments',
    'shared-prompts',
    'ai-card-summons'
  ].map((s) => [s, s] as const)
]);
const sections = [
  'arena',
  'guide',
  'build',
  'grammarbles',
  'chat',
  'showcase',
  'friends',
  'settings',
  'earn',
  'playlists',
  'missions',
  'management',
  'daily-reflection',
  'privacy',
  'achievements',
  'apprentice',
  'magazine',
  'sponsor',
  'teachers',
  'my-classes',
  'groups',
  'prompts',
  'bridge-builder',
  'exam-report',
  'hagwon-ask',
  'hagwon-check',
  'users'
];
const tabs = [
  'discover',
  'videos',
  'links',
  'subjects',
  'ai-cards',
  'trade',
  'reflections',
  'search'
];

// Only literal registry values cross the measurement boundary. The navigation
// key is private to the page-view controller and may distinguish individual IDs.
export function analyticsRoute(
  input: string,
  origin: string,
  options?: { preserveUtms?: boolean }
) {
  let url: URL;
  try {
    url = new URL(input, origin);
  } catch {
    url = new URL('/other', origin);
  }
  const local = url.origin === origin;
  const path = url.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const [, section, detail, third] = path.split('/');
  let page = '/other';
  let group = 'other';
  const quiet =
    !local ||
    /^\/(?:auth|reset|verify|join|cli|mcp\/authorize|app-capture|app-secrets\/parent|build\/preview|signup\/guardian)(?:\/|$)/.test(
      path
    );
  const tab =
    section === 'explore' ? detail || url.searchParams.get('tab') : section;
  if (local && !quiet) {
    if (path === '/') [page, group] = ['/', 'home'];
    else if (section === 'build' && detail && third === 'analytics') {
      [page, group] = ['/build/analytics', 'build'];
    } else if (detail && detailGroups.has(section)) {
      group = detailGroups.get(section)!;
      page =
        section === 'app'
          ? '/app/play'
          : section === 'users'
            ? '/users/profile'
            : '/' + section + '/detail';
    } else if (section === 'explore' || tabs.includes(section)) {
      group = 'explore';
      page = '/explore/' + (tab && tabs.includes(tab) ? tab : 'discover');
    } else if (section === 'bridge' && detail === 'c')
      [page, group] = ['/bridge/checkin', 'bridge'];
    else if (['parents', 'parent', 'parent-dashboard'].includes(section))
      [page, group] = ['/parents', 'parents'];
    else if (
      [
        '/lumine-pass',
        '/pass',
        '/lumine-pass/parent',
        '/lumine-pass/success',
        '/billing/manage',
        '/term-pass'
      ].includes(path)
    ) {
      [page, group] = [
        path === '/pass' ? '/lumine-pass' : path,
        'monetization'
      ];
    } else if (path === '/lumine-app/signin') [page, group] = [path, 'signin'];
    else if (sections.includes(section))
      [page, group] = ['/' + section, section];
  }
  const navigationPath = [
    '/pass',
    '/parent',
    '/parent-dashboard',
    '/parents'
  ].includes(path)
    ? page
    : url.pathname.replace(/\/+$/, '');
  const key =
    navigationPath +
    '?' +
    ['tab', 'view', 'page', 'id', 'q']
      .map((k) => encodeURIComponent(url.searchParams.get(k) || ''))
      .join('&');
  const baseLocation = local ? origin + page : '';
  const pageLocation =
    baseLocation && !quiet && options?.preserveUtms
      ? withSanitizedUtms(baseLocation, readCampaign(url.searchParams))
      : baseLocation;
  return {
    key,
    quiet,
    page_path: page,
    content_group: group,
    page_location: pageLocation
  };
}

const referralHosts = new Map([
  ['www.google.com', 'https://www.google.com/'],
  ['www.google.co.kr', 'https://www.google.co.kr/'],
  ['search.naver.com', 'https://search.naver.com/'],
  ['m.search.naver.com', 'https://search.naver.com/'],
  ['m.youtube.com', 'https://www.youtube.com/'],
  ['www.youtube.com', 'https://www.youtube.com/'],
  ['l.kakao.com', 'https://l.kakao.com/']
]);
export function analyticsReferrer(input: string, origin: string) {
  if (!input) return '';
  try {
    const url = new URL(input, origin);
    if (
      url.origin === origin ||
      /^https:\/\/(?:www\.)?(?:twin-kle\.com|twinkle\.network|lumine\.network)$/.test(
        url.origin
      )
    ) {
      const route = analyticsRoute(url.href, url.origin);
      return route.quiet ? '' : route.page_location;
    }
    return referralHosts.get(url.hostname) || '';
  } catch {
    return '';
  }
}
