export const themes = {
  clean: 'Twinkle Clean',
  midnight: 'Midnight Arcade',
  ink: 'Editorial Ink',
  pixel: 'Pixel Studio'
};
export const covers = {
  bar: 'Minimal Accent Bar',
  banner: 'Featured Build Banner',
  horizon: 'Pixel Art Horizon',
  gradient: 'Sleek Gradient'
};
export const layouts = {
  balanced: 'Balanced Grid',
  spotlight: 'Spotlight Hero',
  single: 'Single-Column Story'
};
export const audiences = {
  public: 'Everyone on Twinkle',
  friends: 'Twinkle Friends',
  link: 'Share Link',
  private: 'Only me'
};
export const titles = {
  builds: 'Built with Lumine',
  mastery: 'Mastery & Achievements',
  posts: 'Art & Writing',
  comments: 'In the Conversation'
};
export type Section = keyof typeof titles;
export type Visibility = keyof typeof audiences;
export interface Item {
  section: Section;
  id: number | string;
  title: string;
  detail: string;
  excerpt?: string;
  date?: string;
  thumbnailUrl?: string;
  value?: string;
  badge?: string;
  unit?: string;
  suggested?: boolean;
  reason?: string;
}
interface Style {
  theme: keyof typeof themes;
  coverStyle: keyof typeof covers;
  layoutMode: keyof typeof layouts;
}
export type Preferences = Style & {
  visibility: Visibility;
  sectionOrder: Section[];
  hiddenSections: Section[];
  customTagline: string | null;
  showEditorNote: boolean;
  selectedBuildIds: number[];
  selectedMetricKeys: string[];
  selectedPostIds: number[];
  selectedCommentIds: number[];
  heroBuildId: number | null;
  spotlight:
    { type: 'build'; id: number } | { type: 'metric'; key: string } | null;
};
export type Projection = Style & {
  username: string;
  tagline: string;
  notes: string[];
  banner: Item | null;
  spotlight: Item | null;
  groups: { section: Section; items: Item[] }[];
};
export interface Studio {
  id: number;
  revision: number;
  memberCustomizationJson: Preferences;
  candidates: Item[];
  linkExpiresAt: number | null;
  needsReview: boolean;
}
export interface ResponseData {
  projection: Projection;
  visitorProjection?: Projection;
  studio?: Studio;
  previewHash?: string;
  token?: string;
  canEdit?: boolean;
  isAdminPreview?: boolean;
  visibility?: Visibility;
}
export interface Change {
  revision: number;
  memberCustomizationJson?: Preferences;
  confirmVisibilityChange?: boolean;
  previewHash?: string;
  resetToSuggested?: boolean;
}
export interface HighlightsApi {
  loadShowings(): Promise<Showings>;
  chooseShowing(id: number, show: boolean): Promise<Showings>;
  loadHighlights: (username: string, token?: string) => Promise<ResponseData>;
  previewHighlights: (id: number, p: Preferences) => Promise<ResponseData>;
  saveHighlights: (id: number, change: Change) => Promise<ResponseData>;
  manageHighlightsLink: (
    id: number,
    change: Change,
    revoke: boolean
  ) => Promise<ResponseData>;
}
const selection = {
  builds: 'selectedBuildIds',
  mastery: 'selectedMetricKeys',
  posts: 'selectedPostIds',
  comments: 'selectedCommentIds'
} as const;
export const chosen = (p: Preferences, i: Item) =>
  (p[selection[i.section]] as Item['id'][]).includes(i.id);
export function toggle(p: Preferences, i: Item, hero = false): Preferences {
  const field = selection[i.section];
  const ids = p[field];
  const next = {
    ...p,
    [field]:
      chosen(p, i) && !hero
        ? ids.filter((x) => x !== i.id)
        : [...new Set([...ids, i.id])]
  };
  if (hero) {
    next.heroBuildId = Number(i.id);
    next.spotlight = { type: 'build', id: Number(i.id) };
    next.hiddenSections = p.hiddenSections.filter((k) => k !== 'builds');
  }
  if (next.heroBuildId && !next.selectedBuildIds.includes(next.heroBuildId))
    next.heroBuildId = null;
  const pin = next.spotlight;
  if (
    pin &&
    (pin.type === 'build'
      ? !next.selectedBuildIds.includes(pin.id)
      : !next.selectedMetricKeys.includes(pin.key))
  )
    next.spotlight = null;
  return next;
}
export function consentChange(
  revision: number,
  p: Preferences,
  preview: ResponseData,
  confirmed: boolean
): Change | null {
  if (p.visibility === 'private')
    return { revision, memberCustomizationJson: p };
  if (!confirmed || !preview.projection.groups.length || !preview.previewHash)
    return null;
  return {
    revision,
    memberCustomizationJson: p,
    confirmVisibilityChange: true,
    previewHash: preview.previewHash
  };
}

type Said = Record<'ko' | 'en', string>;
export interface Showings {
  items: Array<{
    id: number;
    // the title they were picked with
    honor: Said | null;
    // once a day for each parent who sees it and each other member who opens
    // it: harder work pays more
    reward: Record<'parent' | 'member', { coins: number; xp: number; aDay: number }>;
    subject: Said;
    title: Said;
    current: boolean;
    url: string;
    show: boolean | null;
    state: 'ask' | 'off' | 'on' | 'needs_parent' | 'parent_asked' | 'parent_no';
    // a parent's yes is needed first: connect one, or ask the connected one
    needs?: 'connect' | 'parent' | null;
    // a picture of the app they made
    imageUrl?: string | null;
    // or the newest result on the story
    score?: { right: number; total: number } | null;
    member: { username: string; pictureUrl: string | null; since: Said };
    today: number;
    week: number;
    coinsToday: number;
    xpToday: number;
  }>;
}
