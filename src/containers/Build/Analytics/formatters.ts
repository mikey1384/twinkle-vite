import type { AnalyticsSurface, AppAnalyticsHostRow } from './types';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

export function formatCount(value: number): string {
  const n = Math.max(0, Math.round(Number(value) || 0));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString('en-US');
}

export function formatExactCount(value: number): string {
  return Math.max(0, Math.round(Number(value) || 0)).toLocaleString('en-US');
}

export function formatPercent(rate: number, digits = 1): string {
  const clamped = Math.max(0, Math.min(1, Number(rate) || 0));
  const pct = clamped * 100;
  if (pct === 0) return '0%';
  if (pct === 100) return '100%';
  return `${pct.toFixed(digits).replace(/\.0+$/, '')}%`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s === 0) return '0s';
  if (s < 60) return `${s}s`;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins < 60) return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

export function formatBootMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms <= 0) return '—';
  if (ms >= 1000) return `${(ms / 1000).toFixed(2).replace(/\.?0+$/, '')}s`;
  return `${Math.round(ms)}ms`;
}

export function formatDayShort(dayKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dayKey || ''));
  if (!match) return dayKey;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  return `${MONTHS[monthIdx] || match[2]} ${day}`;
}

export function formatDayRange(startDayKey: string, endDayKey: string): string {
  if (!startDayKey || !endDayKey) return '';
  return `${formatDayShort(startDayKey)} – ${formatDayShort(endDayKey)}`;
}

let regionNames: Intl.DisplayNames | null = null;
function getRegionNames(): Intl.DisplayNames | null {
  if (regionNames) return regionNames;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
    }
  } catch {
    regionNames = null;
  }
  return regionNames;
}

const COUNTRY_FALLBACK: Record<string, string> = {
  KR: 'South Korea',
  US: 'United States',
  JP: 'Japan',
  CA: 'Canada',
  GB: 'United Kingdom',
  AU: 'Australia',
  DE: 'Germany',
  FR: 'France',
  SG: 'Singapore',
  TW: 'Taiwan',
  XX: 'Unknown'
};

export function formatCountryName(code: string): string {
  const upper = String(code || 'XX').toUpperCase().slice(0, 2);
  if (upper === 'XX') return 'Unknown';
  const resolved = getRegionNames()?.of(upper);
  if (resolved && resolved !== upper) return resolved;
  return COUNTRY_FALLBACK[upper] || upper;
}

export interface HostFilterOption {
  id: string;
  label: string;
  surface: AnalyticsSurface;
  host: string | null;
  badge?: string;
}

export function buildHostFilterOptions(
  hosts: AppAnalyticsHostRow[]
): HostFilterOption[] {
  const options: HostFilterOption[] = [
    { id: 'all', label: 'All', surface: 'all', host: null }
  ];
  const seenHosts = new Set<string>();

  for (const row of hosts) {
    if (row.surface === 'custom_domain' && !seenHosts.has(row.host)) {
      seenHosts.add(row.host);
      options.push({
        id: `host:${row.host}`,
        label: row.host,
        surface: 'custom_domain',
        host: row.host
      });
    }
  }
  for (const row of hosts) {
    if (row.surface === 'lumine_subdomain' && !seenHosts.has(row.host)) {
      seenHosts.add(row.host);
      options.push({
        id: `host:${row.host}`,
        label: row.host,
        surface: 'lumine_subdomain',
        host: row.host
      });
    }
  }
  options.push({
    id: 'surface:twinkle',
    label: 'Inside Twinkle',
    surface: 'twinkle',
    host: null
  });
  return options;
}

export function formatSurfaceBadge(
  surface: 'custom_domain' | 'lumine_subdomain' | 'twinkle'
): string {
  if (surface === 'custom_domain') return 'Custom domain';
  if (surface === 'lumine_subdomain') return 'Lumine link';
  return 'Twinkle';
}
