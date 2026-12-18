export const profileSectionKeys = [
  'reflectionStats',
  'builds',
  'projectsPortfolio',
  'pictures',
  'pinnedAICards',
  'achievementsUnlocks',
  'intro',
  'featuredSubjects',
  'notableActivities',
  'xpAnalysis',
  'missionProgress',
  'watched',
  'likes'
];

export const profileSectionLabels: Record<string, string> = {
  reflectionStats: 'Daily Reflection Stats',
  intro: 'Intro',
  pictures: 'Pictures',
  builds: 'Builds',
  projectsPortfolio: 'Projects I Build & Back',
  pinnedAICards: 'AI Cards',
  featuredSubjects: 'Featured',
  notableActivities: 'Notable Activities',
  xpAnalysis: 'XP Analysis',
  missionProgress: 'Mission Progress',
  achievementsUnlocks: 'Achievements & Unlocks',
  watched: 'Watched',
  likes: 'Likes'
};

const legacyActivitySectionKeys = [
  'featuredSubjects',
  'notableActivities',
  'xpAnalysis',
  'missionProgress'
];

export function normalizeSectionOrder(sectionOrder: unknown) {
  const allowed = new Set(profileSectionKeys);
  const seen = new Set<string>();
  const normalized: string[] = [];
  if (Array.isArray(sectionOrder)) {
    for (const rawKey of sectionOrder) {
      const key = String(rawKey);
      if (key === 'activities') {
        for (const activityKey of legacyActivitySectionKeys) {
          if (seen.has(activityKey)) continue;
          seen.add(activityKey);
          normalized.push(activityKey);
        }
        continue;
      }
      if (!allowed.has(key) || seen.has(key)) continue;
      seen.add(key);
      normalized.push(key);
    }
  }
  // Stats used to sit above every reorderable section. Keep that position
  // for existing profiles until the member explicitly moves it.
  if (!seen.has('reflectionStats')) {
    seen.add('reflectionStats');
    normalized.unshift('reflectionStats');
  }
  for (const key of profileSectionKeys) {
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(key);
    }
  }
  return normalized;
}

export type DisplayMode = 'full' | 'compact' | 'hidden';
export type SectionModes = Record<string, DisplayMode>;

export function getSectionModes(saved?: Partial<SectionModes>): SectionModes {
  return Object.fromEntries(
    profileSectionKeys.map((key) => {
      const mode = saved?.[key];
      const fallback =
        key === 'likes' || key === 'watched' ? 'compact' : 'full';
      return [
        key,
        mode === 'compact' || mode === 'hidden' || mode === 'full'
          ? mode
          : fallback
      ];
    })
  );
}

export const presets = {
  Creator: {
    icon: '🎨',
    description: 'Builds, pictures and posts up front',
    full: ['builds', 'pictures', 'featuredSubjects', 'notableActivities'],
    hidden: ['watched', 'likes']
  },
  Collector: {
    icon: '💎',
    description: 'AI cards, badges and unlocks',
    full: ['pinnedAICards', 'achievementsUnlocks', 'pictures'],
    hidden: ['likes']
  },
  Explorer: {
    icon: '🧭',
    description: 'What I watch, like and talk about',
    full: ['featuredSubjects', 'watched', 'likes', 'reflectionStats'],
    hidden: []
  }
};
export function applyPreset(name: keyof typeof presets) {
  const preset = presets[name];
  const order = [
    ...preset.full,
    ...profileSectionKeys.filter((key) => !preset.full.includes(key))
  ];
  const hidden: readonly string[] = preset.hidden;
  return {
    order,
    modes: Object.fromEntries(
      order.map((key) => [
        key,
        preset.full.includes(key)
          ? 'full'
          : hidden.includes(key)
            ? 'hidden'
            : 'compact'
      ])
    ) as SectionModes
  };
}
