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
  // Preserve feed intents, anchors, and other existing Home deep links.
  if (location.hash || location.state) return 'community';
  if (location.search === '?home=teacher') return 'teacher';
  return location.search ? 'community' : preference;
}

export function resumeLabel({ currentTime, totalTime }: RecentVideo) {
  if (!(currentTime >= 15 && totalTime - currentTime >= 15)) return '';
  const seconds = Math.floor(currentTime);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
