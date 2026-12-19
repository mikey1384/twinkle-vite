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
    'referral',
    'organic',
    'social',
    'email',
    'cpc',
    'display',
    'affiliate',
    'sms',
    'audio',
    'video',
    'push',
    'paid_social',
    'paid_video'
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

const UTM_MEDIUM_ALIASES: Record<string, string> = {
  share: 'referral',
  stage5: 'referral',
  paid: 'cpc'
};

const DEFAULT_MEDIUM_BY_SOURCE: Record<string, string> = {
  kakao: 'social',
  kakao_share: 'social',
  youtube: 'social',
  newsletter: 'email',
  naver: 'referral',
  stage5: 'referral',
  showcase: 'referral'
};

export type Campaign = Partial<Record<keyof typeof campaignCodes, string>>;

export function normalizeUtmMedium(
  rawMedium: string | null | undefined,
  source?: string | null
): string | undefined {
  const lowered = typeof rawMedium === 'string' ? rawMedium.trim().toLowerCase() : '';
  const mapped = UTM_MEDIUM_ALIASES[lowered] || lowered;
  if (campaignCodes.utm_medium.includes(mapped)) return mapped;
  if (source && campaignCodes.utm_source.includes(source)) {
    return DEFAULT_MEDIUM_BY_SOURCE[source] || 'referral';
  }
  return undefined;
}

export function normalizeCampaign(raw: Record<string, unknown>): Campaign {
  const result: Campaign = {};
  const rawSource =
    typeof raw.utm_source === 'string' ? raw.utm_source.trim().toLowerCase() : '';
  if (campaignCodes.utm_source.includes(rawSource)) {
    result.utm_source = rawSource;
    const rawMedium =
      typeof raw.utm_medium === 'string' ? raw.utm_medium : undefined;
    result.utm_medium = normalizeUtmMedium(rawMedium, rawSource);
    const rawCampaign =
      typeof raw.utm_campaign === 'string' ? raw.utm_campaign.trim() : '';
    if (campaignCodes.utm_campaign.includes(rawCampaign)) {
      result.utm_campaign = rawCampaign;
    }
  }
  const rawLang = typeof raw.lang === 'string' ? raw.lang.trim().toLowerCase() : '';
  if (campaignCodes.lang.includes(rawLang)) result.lang = rawLang;
  const rawEntry =
    typeof raw.entry_source === 'string' && raw.entry_source
      ? raw.entry_source.trim().toLowerCase()
      : typeof raw.ref === 'string'
        ? raw.ref.trim().toLowerCase()
        : '';
  if (campaignCodes.entry_source.includes(rawEntry)) {
    result.entry_source = rawEntry;
  }
  return result;
}

export function readCampaign(params: URLSearchParams): Campaign {
  return normalizeCampaign({
    utm_source: params.get('utm_source'),
    utm_medium: params.get('utm_medium'),
    utm_campaign: params.get('utm_campaign'),
    lang: params.get('lang'),
    entry_source: params.get('entry_source') || params.get('ref')
  });
}

export function clearStoredCampaign() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem('ga-campaign');
  } catch {
    // Storage can be blocked.
  }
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
  const normalized = normalizeCampaign(campaign);
  return Object.fromEntries(
    Object.entries({
      campaign_source: normalized.utm_source,
      campaign_medium: normalized.utm_medium,
      campaign_name: normalized.utm_campaign,
      entry_source: normalized.entry_source,
      lang: normalized.lang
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
