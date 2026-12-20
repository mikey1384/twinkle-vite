export type HomeMode = 'teacher' | 'community';

export interface RecentVideo {
  id: number;
  title: string;
  content: string;
  currentTime: number;
  totalTime: number;
  timeStamp: number;
}

export interface TeacherOverview {
  eligible: true;
  homePreference: HomeMode;
  recentVideos: RecentVideo[];
}

export function homeMode(
  preference: HomeMode,
  location: { search: string; hash: string; state: unknown }
): HomeMode {
  const query = new URLSearchParams(location.search);
  const state = location.state;
  // Router metadata and campaign parameters are not requests to open Posts.
  if (
    location.hash ||
    query.has('feed') ||
    (state &&
      typeof state === 'object' &&
      ('action' in state ||
        'homeFeedActionIntent' in state ||
        'homeFeedNavigation' in state))
  )
    return 'community';
  const requested = query.get('home');
  if (requested === 'teacher' || requested === 'community') return requested;
  return preference;
}

export function resumeLabel({ currentTime, totalTime }: RecentVideo) {
  if (!(currentTime >= 15 && totalTime - currentTime >= 15)) return '';
  const seconds = Math.floor(currentTime);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

// A browser entry remembers the choice it displayed, even if the member
// changes the default later. Only a fresh, unqualified Home uses the default.
export interface HomeVisit {
  key: string;
  mode: HomeMode;
  videoScroll: { current: number; ids: number[] } | null;
}

export interface TeacherHomeCache {
  viewerId: number;
  overview: TeacherOverview;
  visits: HomeVisit[];
}

export function rememberHomeVisit(
  previous: TeacherHomeCache | null,
  viewerId: number,
  overview: TeacherOverview,
  visit: HomeVisit
): TeacherHomeCache {
  const visits = previous?.viewerId === viewerId ? previous.visits : [];
  return {
    viewerId,
    overview,
    visits: [visit, ...visits.filter((item) => item.key !== visit.key)].slice(
      0,
      64
    )
  };
}
