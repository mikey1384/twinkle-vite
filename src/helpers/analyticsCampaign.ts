export const campaignCodes = {
  utm_source: [
    'kakao',
    'kakao_share',
    'naver',
    'youtube',
    'stage5',
    'showcase',
    'newsletter'
  ],
  utm_medium: [
    'social',
    'share',
    'email',
    'referral',
    'stage5',
    'paid',
    'organic'
  ],
  utm_campaign: [
    'lumine_launch',
    'builder_pass',
    'korean_parent',
    'parent_launch',
    'tw01_active_a',
    'tw01_active_b'
  ],
  lang: ['en', 'ko'],
  entry_source: ['stage5', 'badge', 'showcase', 'direct', 'app', 'parent']
};
type Campaign = Partial<Record<keyof typeof campaignCodes, string>>;
export function readCampaign(params: URLSearchParams): Campaign {
  const result: Campaign = {};
  for (const key of Object.keys(campaignCodes) as (keyof Campaign)[]) {
    const value =
      params.get(key) || (key === 'entry_source' && params.get('ref')) || '';
    if (campaignCodes[key].includes(value)) result[key] = value;
  }
  return result;
}
export function currentCampaign(): Campaign {
  if (typeof window === 'undefined') return {};
  const params = new URL(window.location.href || '/', window.location.origin)
    .searchParams;
  const entry = readCampaign(params);
  if (!entry.entry_source && window.location.pathname === '/showcase')
    entry.entry_source = 'showcase';
  try {
    const stored = readCampaign(
      new URLSearchParams(window.sessionStorage.getItem('ga-campaign') || '')
    );
    const result = {
      ...(entry.utm_source || entry.utm_campaign ? {} : stored),
      ...entry
    };
    window.sessionStorage.setItem(
      'ga-campaign',
      new URLSearchParams(result).toString()
    );
    return result;
  } catch {
    return entry;
  }
}
export function campaignFields(campaign: Campaign) {
  return Object.fromEntries(
    Object.entries({
      campaign_source: campaign.utm_source,
      campaign_medium: campaign.utm_medium,
      campaign_name: campaign.utm_campaign,
      entry_source: campaign.entry_source,
      lang: campaign.lang
    }).filter(([, value]) => value)
  );
}
export function withCampaign(path: string) {
  const campaign = currentCampaign();
  if (!Object.keys(campaign).length) return path;
  const url = new URL(path, 'https://twinkle.network');
  for (const [key, value] of Object.entries(campaign)) {
    if (!url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return url.pathname + url.search + url.hash;
}
