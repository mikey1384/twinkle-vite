// Subject Spark Phase 2 (12-10): a Lv.10+ Subject can grow into a cozy
// mini-forum. This file mirrors the canonical API contract
// (work/feat-20261210-subject-spark-phase2/CONTRACT.md) so the website gates
// controls the same way the server does. The server stays the only source of
// truth: every mutation waits for its canonical { sparkForum } answer.
//
// Product rulings (Mikey, 12-10):
// - 9 Branch Points across 3 paths × 5 tiers (15 perks): no Subject can unlock
//   everything, so every forum grows a distinct identity through tradeoffs.
// - Co-Keeper slots come with the level (0 / 1 / 2 / 4).
// - 100% opt-in: plainMode defaults ON and every perk has its own OFF-by-
//   default switch, even at Lv.100 with all 9 points spent.

export const SPARK_FORUM_UNLOCK_LEVEL = 10;
export const SPARK_FORUM_BRANCH_POINT_LEVELS = [
  10, 15, 20, 25, 35, 50, 65, 80, 100
] as const;
export const SPARK_FORUM_MAX_BRANCH_POINTS =
  SPARK_FORUM_BRANCH_POINT_LEVELS.length;
export const SPARK_FORUM_RESPEC_COOLDOWN_SECONDS = 604800;
export const SPARK_FORUM_BLOG_LEVEL = 35;
export const SPARK_FORUM_MAX_FLAIRS = 5;
export const SPARK_FORUM_MAX_SUB_BOARDS = 5;
export const SPARK_FORUM_POLL_MIN_OPTIONS = 2;
export const SPARK_FORUM_POLL_MAX_OPTIONS = 5;
export const SPARK_FORUM_TUCKED_LABEL =
  'Tucked away by forum keeper — tap to view';
// Excerpt cards (Pinboard, Reply of the Week, Hall of Fame) never print a
// tucked reply's body; they show this instead.
export const SPARK_FORUM_TUCKED_EXCERPT = 'Tucked away by forum keeper';
// Mirrors twinkle-api helpers/karma/subjectSparkForumCatalog.ts (plainText
// caps, counted in code points after trim). Keep both sides identical.
export const SPARK_FORUM_TEXT_LIMITS = {
  flairLabel: 24,
  subBoardLabel: 32,
  subBoardDescription: 120,
  noticeTitle: 120,
  noticeBody: 2000,
  pollQuestion: 200,
  pollOption: 80,
  memberTitle: 48,
  tuckReason: 240,
  guestbookGreeting: 1000,
  aboutBlurb: 1000
} as const;
// A charter or weekly prompt needs a non-empty title on the API. A
// guidelines-only charter is saved under this heading.
export const SPARK_FORUM_DEFAULT_CHARTER_TITLE = 'House rules';

export type SparkForumPathKey = 'curator' | 'hearth' | 'guild';
export type SparkForumPerkId =
  | 'curator_1'
  | 'curator_2'
  | 'curator_3'
  | 'curator_4'
  | 'curator_5'
  | 'hearth_1'
  | 'hearth_2'
  | 'hearth_3'
  | 'hearth_4'
  | 'hearth_5'
  | 'guild_1'
  | 'guild_2'
  | 'guild_3'
  | 'guild_4'
  | 'guild_5';
export type SparkForumThemeKey =
  | 'plain'
  | 'parchment'
  | 'woodland'
  | 'midnight'
  | 'arcade'
  | 'pastel';
export type SparkForumCoverKey =
  | 'none'
  | 'library'
  | 'meadow'
  | 'twilight'
  | 'arcade'
  | 'atelier'
  | 'starlight';
export type SparkForumLayoutMode = 'standard' | 'blog';
export type SparkForumFeatureKey =
  | 'theme'
  | 'cover'
  | 'blogLayout'
  | 'pinboard'
  | 'flairs'
  | 'charter'
  | 'hallOfFame'
  | 'subBoards'
  | 'regularTitles'
  | 'poll'
  | 'guestbook'
  | 'signatureStudio'
  | 'weeklyPrompt'
  | 'replyOfTheWeek'
  | 'showcase'
  | 'chronicle'
  | 'sovereignCrest';
export type SparkForumFlairColor =
  | 'amber'
  | 'emerald'
  | 'sky'
  | 'violet'
  | 'rose'
  | 'slate';
export type SparkForumViewerRole = 'owner' | 'co_keeper' | 'viewer';

export interface SparkForumFlair {
  id: string;
  label: string;
  color: SparkForumFlairColor | string;
}

export interface SparkForumSubBoard {
  id: string;
  label: string;
  description?: string;
}

export interface SparkForumPoll {
  id: number;
  question: string;
  options: string[];
  counts: number[];
  totalVotes: number;
  isOpen: boolean;
  viewerOptionIndex: number | null;
  createdAt: number;
}

export interface SparkForumCoKeeper {
  userId: number;
  username: string;
  profilePicUrl: string | null;
  appointedAt: number;
}

export interface SparkForumCommentMeta {
  commentId: number;
  flairId: string | null;
  subBoardId: string | null;
  isTucked: boolean;
  tuckedReason: string | null;
  tuckedByUsername: string | null;
}

export interface SparkForumShowcaseBuild {
  id: number;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  username: string | null;
}

export interface SparkForumChronicle {
  foundedAt: number;
  totalReplies: number;
  uniqueRegulars: number;
  topRegulars: Array<{
    userId: number;
    username: string;
    profilePicUrl: string | null;
    replyCount: number;
    title: string | null;
  }>;
}

export interface SparkForumConfig {
  charter: { title: string; body: string } | null;
  flairs: SparkForumFlair[];
  subBoards: SparkForumSubBoard[];
  pinnedCommentIds: number[];
  hallOfFameCommentIds: number[];
  weeklyPrompt: { title: string; body: string; updatedAt: number } | null;
  replyOfTheWeekCommentId: number | null;
  showcaseBuildId: number | null;
  guestbookGreeting: string;
  aboutBlurb: string;
}

export interface SubjectSparkForumState {
  subjectId: number;
  ownerUserId: number;
  level: number;
  sparkPoints: number;
  totalBranchPoints: number;
  spentBranchPoints: number;
  availableBranchPoints: number;
  unlockedPerks: string[];
  plainMode: boolean;
  activeFeatures: Record<string, boolean>;
  themeKey: SparkForumThemeKey;
  coverKey: SparkForumCoverKey;
  layoutMode: SparkForumLayoutMode;
  config: SparkForumConfig;
  coKeepers: SparkForumCoKeeper[];
  maxCoKeepers: number;
  memberTitles: Record<string, string>;
  activePoll: SparkForumPoll | null;
  commentMeta: Record<string, SparkForumCommentMeta>;
  showcaseBuild: SparkForumShowcaseBuild | null;
  chronicle: SparkForumChronicle | null;
  viewerRole: SparkForumViewerRole;
  respecAvailableAt: number | null;
}

// The partial body PUT /settings accepts.
export interface SparkForumSettingsPatch {
  plainMode?: boolean;
  activeFeatures?: Partial<Record<SparkForumFeatureKey, boolean>>;
  themeKey?: SparkForumThemeKey;
  coverKey?: SparkForumCoverKey;
  layoutMode?: SparkForumLayoutMode;
  charter?: { title: string; body: string } | null;
  flairs?: SparkForumFlair[];
  subBoards?: SparkForumSubBoard[];
  guestbookGreeting?: string;
  aboutBlurb?: string;
  showcaseBuildId?: number | null;
  pinnedCommentIds?: number[];
  hallOfFameCommentIds?: number[];
  weeklyPrompt?: { title: string; body: string } | null;
  replyOfTheWeekCommentId?: number | null;
}

export interface SparkForumCommentMetaPatch {
  flairId?: string | null;
  subBoardId?: string | null;
  isTucked?: boolean;
  tuckedReason?: string | null;
}

// Owner-only settings fields; a Co-Keeper may change only the others.
export const SPARK_FORUM_OWNER_ONLY_SETTINGS = [
  'plainMode',
  'activeFeatures',
  'themeKey',
  'coverKey',
  'layoutMode',
  'charter',
  'flairs',
  'subBoards',
  'guestbookGreeting',
  'aboutBlurb',
  'showcaseBuildId'
] as const;
export const SPARK_FORUM_KEEPER_SETTINGS = [
  'pinnedCommentIds',
  'hallOfFameCommentIds',
  'weeklyPrompt',
  'replyOfTheWeekCommentId'
] as const;

/* ------------------------------------------------------------------ */
/* Perk catalog                                                         */
/* ------------------------------------------------------------------ */

export interface SparkForumPerk {
  id: SparkForumPerkId;
  path: SparkForumPathKey;
  tier: 1 | 2 | 3 | 4 | 5;
  minLevel: number;
  prereq: SparkForumPerkId | null;
  name: string;
  description: string;
  effect: string;
  feature: SparkForumFeatureKey | null;
  icon: SparkForumIconName;
}

export interface SparkForumPath {
  key: SparkForumPathKey;
  name: string;
  blurb: string;
  color: string;
  icon: SparkForumIconName;
}

export type SparkForumIconName =
  | 'pin'
  | 'tag'
  | 'scroll'
  | 'hall'
  | 'folders'
  | 'palette'
  | 'image'
  | 'medal'
  | 'layout'
  | 'poll'
  | 'book'
  | 'shield'
  | 'quill'
  | 'star'
  | 'game'
  | 'timeline'
  | 'crown'
  | 'lock'
  | 'eye'
  | 'eyeoff'
  | 'tree'
  | 'x'
  | 'check'
  | 'refresh'
  | 'wand'
  | 'users'
  | 'flag'
  | 'sparkle'
  | 'quote'
  | 'heart';

export const SPARK_FORUM_PATHS: SparkForumPath[] = [
  {
    key: 'curator',
    name: "Curator's Hall",
    blurb: 'Forum structure & organization',
    color: '#3d6fd1',
    icon: 'hall'
  },
  {
    key: 'hearth',
    name: 'Hearth & Culture',
    blurb: 'Look, feel & belonging',
    color: '#d9467a',
    icon: 'heart'
  },
  {
    key: 'guild',
    name: 'Guild & Quests',
    blurb: 'Challenges, spotlights & history',
    color: '#1fae6b',
    icon: 'flag'
  }
];

export const SPARK_FORUM_PERKS: SparkForumPerk[] = [
  {
    id: 'curator_1',
    path: 'curator',
    tier: 1,
    minLevel: 10,
    prereq: null,
    name: 'Pinboard',
    description: 'Pin a standout reply to the top of the Subject.',
    effect: 'Pin up to 1 reply (3 at Lv.35+).',
    feature: 'pinboard',
    icon: 'pin'
  },
  {
    id: 'curator_2',
    path: 'curator',
    tier: 2,
    minLevel: 20,
    prereq: 'curator_1',
    name: 'Topic Flairs',
    description: 'Up to 5 custom tags for tagging and filtering replies.',
    effect: 'Flair filter pills above the thread; replies carry their tag.',
    feature: 'flairs',
    icon: 'tag'
  },
  {
    id: 'curator_3',
    path: 'curator',
    tier: 3,
    minLevel: 35,
    prereq: 'curator_2',
    name: 'Forum Charter',
    description: 'A sticky notice board with your house guidelines.',
    effect: 'A wax-sealed Charter notice sits above the thread.',
    feature: 'charter',
    icon: 'scroll'
  },
  {
    id: 'curator_4',
    path: 'curator',
    tier: 4,
    minLevel: 50,
    prereq: 'curator_3',
    name: 'Hall of Fame',
    description: 'A curated Best-Of archive so newcomers find the greatest hits.',
    effect: 'Adds a Hall of Fame tab with framed replies.',
    feature: 'hallOfFame',
    icon: 'medal'
  },
  {
    id: 'curator_5',
    path: 'curator',
    tier: 5,
    minLevel: 75,
    prereq: 'curator_4',
    name: 'Sub-Boards / Chapters',
    description: 'Up to 5 named chapters inside the Subject, like clubhouse rooms.',
    effect: 'Chapter tabs that filter the thread.',
    feature: 'subBoards',
    icon: 'folders'
  },
  {
    id: 'hearth_1',
    path: 'hearth',
    tier: 1,
    minLevel: 10,
    prereq: null,
    name: 'Cozy Themes & Cover Art',
    description:
      'Unlocks the Midnight, Arcade and Pastel themes plus early covers (Library, Meadow, Arcade, Atelier).',
    effect: 'All 5 themes and the early covers in Appearance.',
    feature: null,
    icon: 'palette'
  },
  {
    id: 'hearth_2',
    path: 'hearth',
    tier: 2,
    minLevel: 20,
    prereq: 'hearth_1',
    name: "Regulars' Titles",
    description: 'Give fun member titles that only show inside this Subject.',
    effect: 'A title chip next to regulars’ names on their replies.',
    feature: 'regularTitles',
    icon: 'quill'
  },
  {
    id: 'hearth_3',
    path: 'hearth',
    tier: 3,
    minLevel: 35,
    prereq: 'hearth_2',
    name: 'Header Polls',
    description: 'A live poll in the Subject header (2–5 options).',
    effect: 'Members vote right on the Subject page.',
    feature: 'poll',
    icon: 'poll'
  },
  {
    id: 'hearth_4',
    path: 'hearth',
    tier: 4,
    minLevel: 50,
    prereq: 'hearth_3',
    name: 'Welcome Guestbook',
    description: 'A custom greeting for visitors and a cozier sidebar.',
    effect: 'A welcome card greets every visitor.',
    feature: 'guestbook',
    icon: 'book'
  },
  {
    id: 'hearth_5',
    path: 'hearth',
    tier: 5,
    minLevel: 75,
    prereq: 'hearth_4',
    name: 'Signature Studio',
    description: 'Prestige animated cover accents and sovereign dividers.',
    effect: 'A shimmering prism frame around the cover.',
    feature: 'signatureStudio',
    icon: 'wand'
  },
  {
    id: 'guild_1',
    path: 'guild',
    tier: 1,
    minLevel: 10,
    prereq: null,
    name: 'Weekly Challenge Prompt',
    description: 'A rotating creative prompt banner for the week.',
    effect: 'A challenge card invites fresh replies.',
    feature: 'weeklyPrompt',
    icon: 'game'
  },
  {
    id: 'guild_2',
    path: 'guild',
    tier: 2,
    minLevel: 20,
    prereq: 'guild_1',
    name: 'Reply of the Week',
    description: 'A golden spotlight frame for one standout reply.',
    effect: 'One reply wears the golden ribbon all week.',
    feature: 'replyOfTheWeek',
    icon: 'star'
  },
  {
    id: 'guild_3',
    path: 'guild',
    tier: 3,
    minLevel: 35,
    prereq: 'guild_2',
    name: 'Club Showcase Shelf',
    description: 'Pin one published public Lumine app to the Subject.',
    effect: 'A playable app card on the shelf.',
    feature: 'showcase',
    icon: 'image'
  },
  {
    id: 'guild_4',
    path: 'guild',
    tier: 4,
    minLevel: 50,
    prereq: 'guild_3',
    name: 'Forum Chronicle',
    description: 'An automatic history: founding date, Spark stats, top regulars.',
    effect: 'Adds a Chronicle tab.',
    feature: 'chronicle',
    icon: 'timeline'
  },
  {
    id: 'guild_5',
    path: 'guild',
    tier: 5,
    minLevel: 100,
    prereq: 'guild_4',
    name: 'Sovereign Forum',
    description: 'A sovereign starlight crest banner and a permanent Hall of Fame emblem.',
    effect: 'The Sovereign crest ribbon crowns the forum.',
    feature: 'sovereignCrest',
    icon: 'crown'
  }
];

export const SPARK_FORUM_PERK_BY_ID: Record<SparkForumPerkId, SparkForumPerk> =
  SPARK_FORUM_PERKS.reduce(
    (acc, perk) => {
      acc[perk.id] = perk;
      return acc;
    },
    {} as Record<SparkForumPerkId, SparkForumPerk>
  );

export function getPerksForPath(path: SparkForumPathKey) {
  return SPARK_FORUM_PERKS.filter((perk) => perk.path === path).sort(
    (a, b) => a.tier - b.tier
  );
}

export function isSparkForumPerkId(value: unknown): value is SparkForumPerkId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(SPARK_FORUM_PERK_BY_ID, value)
  );
}

/* ------------------------------------------------------------------ */
/* Themes & covers                                                      */
/* ------------------------------------------------------------------ */

export interface SparkForumThemeTokens {
  bg: string;
  paper: string;
  paper2: string;
  ink: string;
  ink2: string;
  muted: string;
  line: string;
  accent: string;
  accentInk: string;
  accentStrip: string;
  shadow: string;
  headFont: string;
  radius: string;
  dark: boolean;
}

const SERIF =
  "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";
const ROUNDED =
  "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Avenir Next Rounded', 'Avenir Next', 'Segoe UI', sans-serif";
const HUMANIST =
  "'Seravek', 'Gill Sans', 'Gill Sans MT', 'Trebuchet MS', Calibri, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
const UI = 'var(--tw-font-ui, inherit)';

export interface SparkForumTheme {
  key: SparkForumThemeKey;
  name: string;
  swatch: string;
  // starter themes are free at Lv.10; the rest need hearth_1
  tier: 'always' | 'starter' | 'hearth';
  tokens: SparkForumThemeTokens;
}

export const SPARK_FORUM_THEMES: SparkForumTheme[] = [
  {
    key: 'plain',
    name: 'Plain Twinkle',
    swatch: '#e5e7eb',
    tier: 'always',
    tokens: {
      bg: 'transparent',
      paper: '#ffffff',
      paper2: '#f8fafc',
      ink: '#1f2937',
      ink2: '#374151',
      muted: '#64748b',
      line: '#e1e6ee',
      accent: '#3d6fd1',
      accentInk: '#ffffff',
      accentStrip: '#3d6fd1',
      shadow: '0 1px 0 #e1e6ee, 0 3px 10px rgba(15,23,42,0.05)',
      headFont: UI,
      radius: '14px',
      dark: false
    }
  },
  {
    key: 'parchment',
    name: 'Parchment',
    swatch: '#c9975a',
    tier: 'starter',
    tokens: {
      bg: '#efe3c8',
      paper: '#fffaf0',
      paper2: '#f8eedb',
      ink: '#3b2a16',
      ink2: '#4f3a22',
      muted: '#85694a',
      line: '#e3cfa7',
      accent: '#8a5a1f',
      accentInk: '#fffaf0',
      accentStrip: '#8a5a1f',
      shadow: '0 1px 0 #e3cfa7, 0 6px 16px -8px rgba(90,60,20,0.25)',
      headFont: SERIF,
      radius: '10px',
      dark: false
    }
  },
  {
    key: 'woodland',
    name: 'Woodland',
    swatch: '#2f6b3f',
    tier: 'starter',
    tokens: {
      bg: '#e2e9d9',
      paper: '#f9fbf4',
      paper2: '#eef3e5',
      ink: '#1f3324',
      ink2: '#2f4433',
      muted: '#5f735f',
      line: '#cbdac2',
      accent: '#2f6b3f',
      accentInk: '#f4faf0',
      accentStrip: '#2f6b3f',
      shadow: '0 1px 0 #cbdac2, 0 6px 16px -8px rgba(30,60,30,0.22)',
      headFont: HUMANIST,
      radius: '12px',
      dark: false
    }
  },
  {
    key: 'midnight',
    name: 'Midnight Library',
    swatch: '#1c2440',
    tier: 'hearth',
    tokens: {
      bg: '#10162a',
      paper: '#18213b',
      paper2: '#1e2846',
      ink: '#efe7d2',
      ink2: '#d9d1bd',
      muted: '#9ea5c0',
      line: '#2e3b62',
      accent: '#d9b45a',
      accentInk: '#1a1406',
      accentStrip: '#d9b45a',
      shadow: '0 1px 0 #0a0f1e, 0 10px 24px -12px rgba(0,0,0,0.6)',
      headFont: SERIF,
      radius: '10px',
      dark: true
    }
  },
  {
    key: 'arcade',
    name: 'Pixel Arcade',
    swatch: '#ff5fa2',
    tier: 'hearth',
    tokens: {
      bg: '#170d2e',
      paper: '#221440',
      paper2: '#2a1a4f',
      ink: '#f3ecff',
      ink2: '#ddd2f6',
      muted: '#ad9fd6',
      line: '#3e2b6d',
      accent: '#ff5fa2',
      accentInk: '#1a0b22',
      accentStrip:
        'repeating-linear-gradient(90deg,#ff5fa2 0 16px,#4de8ff 16px 32px,#ffe45f 32px 48px)',
      shadow: '4px 4px 0 #0b0618',
      headFont: MONO,
      radius: '4px',
      dark: true
    }
  },
  {
    key: 'pastel',
    name: 'Pastel Studio',
    swatch: '#f9a8d4',
    tier: 'hearth',
    tokens: {
      bg: '#fbeef3',
      paper: '#ffffff',
      paper2: '#fff5f9',
      ink: '#4a2238',
      ink2: '#5e3a4e',
      muted: '#9a7287',
      line: '#f3d5e2',
      accent: '#d9467a',
      accentInk: '#ffffff',
      accentStrip: '#d9467a',
      shadow: '0 2px 0 #f3d5e2, 0 10px 24px -14px rgba(217,70,122,0.35)',
      headFont: ROUNDED,
      radius: '18px',
      dark: false
    }
  }
];

export const SPARK_FORUM_THEME_BY_KEY = SPARK_FORUM_THEMES.reduce(
  (acc, theme) => {
    acc[theme.key] = theme;
    return acc;
  },
  {} as Record<SparkForumThemeKey, SparkForumTheme>
);

export interface SparkForumCover {
  key: SparkForumCoverKey;
  name: string;
  blurb: string;
}

export const SPARK_FORUM_COVERS: SparkForumCover[] = [
  { key: 'none', name: 'No cover', blurb: 'Keep the header clean' },
  { key: 'library', name: 'Library', blurb: 'Warm shelves & a candle' },
  { key: 'meadow', name: 'Meadow', blurb: 'Rolling hills at golden hour' },
  { key: 'twilight', name: 'Twilight', blurb: 'Pines, fireflies & a moon' },
  { key: 'arcade', name: 'Arcade', blurb: 'Synthwave sun & pixel grid' },
  { key: 'atelier', name: 'Atelier', blurb: 'Pastel clouds & paint' },
  { key: 'starlight', name: 'Starlight', blurb: 'The sovereign night sky' }
];

export const SPARK_FORUM_FLAIR_COLORS: Record<SparkForumFlairColor, string> = {
  amber: '#c48f00',
  emerald: '#1a9a5f',
  sky: '#3d6fd1',
  violet: '#7c4dc4',
  rose: '#d9467a',
  slate: '#64748b'
};

export function getFlairColor(color?: string | null) {
  return (
    SPARK_FORUM_FLAIR_COLORS[(color || '') as SparkForumFlairColor] ||
    SPARK_FORUM_FLAIR_COLORS.slate
  );
}

/* ------------------------------------------------------------------ */
/* Level math                                                           */
/* ------------------------------------------------------------------ */

function toLevel(level: unknown) {
  const value = Math.floor(Number(level) || 0);
  return Math.max(0, Math.min(100, value));
}

export function getBranchPointsForLevel(level: unknown) {
  const value = toLevel(level);
  return SPARK_FORUM_BRANCH_POINT_LEVELS.filter((at) => value >= at).length;
}

export function getNextBranchPointLevel(level: unknown) {
  const value = toLevel(level);
  return SPARK_FORUM_BRANCH_POINT_LEVELS.find((at) => at > value) ?? null;
}

export function getMaxCoKeepersForLevel(level: unknown) {
  const value = toLevel(level);
  if (value >= 80) return 4;
  if (value >= 50) return 2;
  if (value >= 25) return 1;
  return 0;
}

export function getPinboardCapacity(level: unknown) {
  return toLevel(level) >= SPARK_FORUM_BLOG_LEVEL ? 3 : 1;
}

/* ------------------------------------------------------------------ */
/* Perk unlock state                                                    */
/* ------------------------------------------------------------------ */

export type SparkForumPerkState =
  | 'unlocked'
  | 'available'
  | 'level_locked'
  | 'needs_prereq'
  | 'no_points';

export function getPerkState(
  perkId: SparkForumPerkId,
  state: Pick<
    SubjectSparkForumState,
    'level' | 'unlockedPerks' | 'availableBranchPoints'
  >
): SparkForumPerkState {
  const perk = SPARK_FORUM_PERK_BY_ID[perkId];
  if (state.unlockedPerks.includes(perkId)) return 'unlocked';
  if (toLevel(state.level) < perk.minLevel) return 'level_locked';
  if (perk.prereq && !state.unlockedPerks.includes(perk.prereq)) {
    return 'needs_prereq';
  }
  if (state.availableBranchPoints <= 0) return 'no_points';
  return 'available';
}

export function getPerkStateLabel(
  perkId: SparkForumPerkId,
  perkState: SparkForumPerkState
) {
  const perk = SPARK_FORUM_PERK_BY_ID[perkId];
  switch (perkState) {
    case 'unlocked':
      return 'Unlocked';
    case 'available':
      return 'Ready to unlock · costs 1 Branch Point';
    case 'level_locked':
      return `Unlocks at Lv.${perk.minLevel}`;
    case 'needs_prereq':
      return `Needs ${
        perk.prereq ? SPARK_FORUM_PERK_BY_ID[perk.prereq].name : ''
      } first`;
    case 'no_points':
      return 'No Branch Points left · respec to change paths';
  }
}

export function getRespecSecondsLeft(
  respecAvailableAt: number | null,
  nowSeconds = Math.floor(Date.now() / 1000)
) {
  if (respecAvailableAt === null || respecAvailableAt === undefined) return 0;
  return Math.max(0, Math.floor(respecAvailableAt - nowSeconds));
}

export function formatRespecWait(seconds: number) {
  if (seconds <= 0) return 'Respec available now';
  const days = Math.floor(seconds / 86400);
  const hours = Math.ceil((seconds % 86400) / 3600);
  if (days >= 1) {
    return `Respec in ${days}d${hours ? ` ${hours}h` : ''}`;
  }
  return `Respec in ${Math.max(1, Math.ceil(seconds / 3600))}h`;
}

/* ------------------------------------------------------------------ */
/* Feature availability & visibility                                    */
/* ------------------------------------------------------------------ */

type GateState = Pick<SubjectSparkForumState, 'level' | 'unlockedPerks'>;

const FEATURE_PERK: Partial<Record<SparkForumFeatureKey, SparkForumPerkId>> =
  SPARK_FORUM_PERKS.reduce(
    (acc, perk) => {
      if (perk.feature) acc[perk.feature] = perk.id;
      return acc;
    },
    {} as Partial<Record<SparkForumFeatureKey, SparkForumPerkId>>
  );

export const SPARK_FORUM_FEATURE_LABELS: Record<SparkForumFeatureKey, string> =
  {
    theme: 'Theme',
    cover: 'Cover art',
    blogLayout: 'Full-size blog page',
    pinboard: 'Pinboard',
    flairs: 'Topic flairs',
    charter: 'Forum charter',
    hallOfFame: 'Hall of Fame',
    subBoards: 'Chapters',
    regularTitles: "Regulars' titles",
    poll: 'Header poll',
    guestbook: 'Welcome guestbook',
    signatureStudio: 'Signature prism',
    weeklyPrompt: 'Weekly challenge',
    replyOfTheWeek: 'Reply of the Week',
    showcase: 'Showcase shelf',
    chronicle: 'Forum chronicle',
    sovereignCrest: 'Sovereign crest'
  };

export const SPARK_FORUM_FEATURE_ORDER: SparkForumFeatureKey[] = [
  'theme',
  'cover',
  'blogLayout',
  'pinboard',
  'flairs',
  'charter',
  'hallOfFame',
  'subBoards',
  'regularTitles',
  'poll',
  'guestbook',
  'signatureStudio',
  'weeklyPrompt',
  'replyOfTheWeek',
  'showcase',
  'chronicle',
  'sovereignCrest'
];

export function getAvailableThemeKeys(state: GateState): SparkForumThemeKey[] {
  const level = toLevel(state.level);
  const hearth = state.unlockedPerks.includes('hearth_1');
  return SPARK_FORUM_THEMES.filter((theme) => {
    if (theme.tier === 'always') return true;
    if (level < SPARK_FORUM_UNLOCK_LEVEL) return false;
    if (theme.tier === 'starter') return true;
    return hearth;
  }).map((theme) => theme.key);
}

export function isCoverAvailable(cover: SparkForumCoverKey, state: GateState) {
  const level = toLevel(state.level);
  const hearth =
    level >= SPARK_FORUM_UNLOCK_LEVEL && state.unlockedPerks.includes('hearth_1');
  switch (cover) {
    case 'none':
      return true;
    case 'library':
    case 'meadow':
      return level >= 20 || hearth;
    case 'arcade':
      return hearth;
    case 'atelier':
      return level >= 50 || hearth;
    case 'twilight':
      return level >= 50;
    case 'starlight':
      return level >= 75;
    default:
      return false;
  }
}

export function getCoverRequirementLabel(cover: SparkForumCoverKey) {
  switch (cover) {
    case 'none':
      return '';
    case 'library':
    case 'meadow':
      return 'Lv.20 or Cozy Themes';
    case 'arcade':
      return 'Needs Cozy Themes & Cover Art';
    case 'atelier':
      return 'Lv.50 or Cozy Themes';
    case 'twilight':
      return 'Unlocks at Lv.50';
    case 'starlight':
      return 'Unlocks at Lv.75';
  }
}

export function getAvailableCoverKeys(state: GateState): SparkForumCoverKey[] {
  return SPARK_FORUM_COVERS.map((cover) => cover.key).filter((key) =>
    isCoverAvailable(key, state)
  );
}

// Is the owner allowed to switch this feature ON? (unlock-wise)
export function isFeatureUnlocked(
  feature: SparkForumFeatureKey,
  state: GateState
) {
  const level = toLevel(state.level);
  if (level < SPARK_FORUM_UNLOCK_LEVEL) return false;
  if (feature === 'theme') return true;
  if (feature === 'cover') return getAvailableCoverKeys(state).length > 1;
  if (feature === 'blogLayout') return level >= SPARK_FORUM_BLOG_LEVEL;
  const perkId = FEATURE_PERK[feature];
  return !!perkId && state.unlockedPerks.includes(perkId);
}

export function getUnlockedFeatures(state: GateState) {
  return SPARK_FORUM_FEATURE_ORDER.filter((feature) =>
    isFeatureUnlocked(feature, state)
  );
}

// Does the forum render at all for visitors? Lv.10+ and opted in.
export function isSparkForumActive(
  state: Pick<SubjectSparkForumState, 'level' | 'plainMode'> | null | undefined
) {
  return (
    !!state &&
    toLevel(state.level) >= SPARK_FORUM_UNLOCK_LEVEL &&
    state.plainMode === false
  );
}

// A feature shows only when the forum is active, the feature is unlocked and
// the owner switched it ON. Nothing is ever forced on.
export function isFeatureVisible(
  state: SubjectSparkForumState | null | undefined,
  feature: SparkForumFeatureKey
) {
  if (!state || !isSparkForumActive(state)) return false;
  if (!isFeatureUnlocked(feature, state)) return false;
  return state.activeFeatures?.[feature] === true;
}

export function resolveThemeKey(
  state: SubjectSparkForumState | null | undefined
): SparkForumThemeKey {
  if (!state || !isFeatureVisible(state, 'theme')) return 'plain';
  return getAvailableThemeKeys(state).includes(state.themeKey)
    ? state.themeKey
    : 'plain';
}

export function resolveCoverKey(
  state: SubjectSparkForumState | null | undefined
): SparkForumCoverKey {
  if (!state || !isFeatureVisible(state, 'cover')) return 'none';
  return isCoverAvailable(state.coverKey, state) ? state.coverKey : 'none';
}

export function shouldUseBlogLayout(
  state: SubjectSparkForumState | null | undefined
) {
  return (
    !!state &&
    state.layoutMode === 'blog' &&
    isFeatureVisible(state, 'blogLayout')
  );
}

export function hasSovereignAccent(
  state: SubjectSparkForumState | null | undefined
) {
  return (
    isFeatureVisible(state, 'signatureStudio') ||
    isFeatureVisible(state, 'sovereignCrest')
  );
}

export function canManageSparkForum(
  state: Pick<SubjectSparkForumState, 'viewerRole'> | null | undefined
) {
  return state?.viewerRole === 'owner' || state?.viewerRole === 'co_keeper';
}

// The quiet owner button shows at Lv.10+ even in plain mode, so the owner can
// always open the tree and opt in. Co-Keepers see it only when there is
// something they can manage (the forum is active).
export function shouldShowSparkTreeButton(
  state: SubjectSparkForumState | null | undefined
) {
  if (!state || toLevel(state.level) < SPARK_FORUM_UNLOCK_LEVEL) return false;
  if (state.viewerRole === 'owner') return true;
  return state.viewerRole === 'co_keeper' && isSparkForumActive(state);
}

/* ------------------------------------------------------------------ */
/* Normalization (defensive parse of the canonical payload)            */
/* ------------------------------------------------------------------ */

const THEME_KEYS = SPARK_FORUM_THEMES.map((theme) => theme.key);
const COVER_KEYS = SPARK_FORUM_COVERS.map((cover) => cover.key);

function toInt(value: unknown, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) : fallback;
}

function toIdList(value: unknown) {
  return Array.isArray(value)
    ? value.map((id) => toInt(id)).filter((id) => id > 0)
    : [];
}

function toText(value: unknown) {
  return typeof value === 'string' ? value : '';
}

export function normalizeSparkForumState(
  raw: any
): SubjectSparkForumState | null {
  if (!raw || typeof raw !== 'object') return null;
  const subjectId = toInt(raw.subjectId);
  if (subjectId <= 0) return null;
  const level = toLevel(raw.level);
  const config = raw.config && typeof raw.config === 'object' ? raw.config : {};
  const unlockedPerks = Array.isArray(raw.unlockedPerks)
    ? raw.unlockedPerks.filter(isSparkForumPerkId)
    : [];
  const totalBranchPoints = toInt(
    raw.totalBranchPoints,
    getBranchPointsForLevel(level)
  );
  const spentBranchPoints = toInt(raw.spentBranchPoints, unlockedPerks.length);
  const viewerRole: SparkForumViewerRole =
    raw.viewerRole === 'owner' || raw.viewerRole === 'co_keeper'
      ? raw.viewerRole
      : 'viewer';
  const activeFeatures: Record<string, boolean> = {};
  if (raw.activeFeatures && typeof raw.activeFeatures === 'object') {
    for (const key of SPARK_FORUM_FEATURE_ORDER) {
      activeFeatures[key] = raw.activeFeatures[key] === true;
    }
  }
  return {
    subjectId,
    ownerUserId: toInt(raw.ownerUserId),
    level,
    sparkPoints: Math.max(0, toInt(raw.sparkPoints)),
    totalBranchPoints,
    spentBranchPoints,
    availableBranchPoints: toInt(
      raw.availableBranchPoints,
      Math.max(0, totalBranchPoints - spentBranchPoints)
    ),
    unlockedPerks,
    // plain is the default: only an explicit false opts in
    plainMode: raw.plainMode !== false,
    activeFeatures,
    themeKey: THEME_KEYS.includes(raw.themeKey) ? raw.themeKey : 'plain',
    coverKey: COVER_KEYS.includes(raw.coverKey) ? raw.coverKey : 'none',
    layoutMode: raw.layoutMode === 'blog' ? 'blog' : 'standard',
    config: {
      charter:
        config.charter && typeof config.charter === 'object'
          ? {
              title: toText(config.charter.title),
              body: toText(config.charter.body)
            }
          : null,
      flairs: Array.isArray(config.flairs)
        ? config.flairs
            .filter((flair: any) => flair && typeof flair.id === 'string')
            .map((flair: any) => ({
              id: flair.id,
              label: toText(flair.label) || flair.id,
              color: toText(flair.color) || 'slate'
            }))
        : [],
      subBoards: Array.isArray(config.subBoards)
        ? config.subBoards
            .filter((board: any) => board && typeof board.id === 'string')
            .map((board: any) => ({
              id: board.id,
              label: toText(board.label) || board.id,
              description: toText(board.description)
            }))
        : [],
      pinnedCommentIds: toIdList(config.pinnedCommentIds),
      hallOfFameCommentIds: toIdList(config.hallOfFameCommentIds),
      weeklyPrompt:
        config.weeklyPrompt && typeof config.weeklyPrompt === 'object'
          ? {
              title: toText(config.weeklyPrompt.title),
              body: toText(config.weeklyPrompt.body),
              updatedAt: toInt(config.weeklyPrompt.updatedAt)
            }
          : null,
      replyOfTheWeekCommentId:
        toInt(config.replyOfTheWeekCommentId) > 0
          ? toInt(config.replyOfTheWeekCommentId)
          : null,
      showcaseBuildId:
        toInt(config.showcaseBuildId) > 0 ? toInt(config.showcaseBuildId) : null,
      guestbookGreeting: toText(config.guestbookGreeting),
      aboutBlurb: toText(config.aboutBlurb)
    },
    coKeepers: Array.isArray(raw.coKeepers)
      ? raw.coKeepers
          .filter((keeper: any) => keeper && toInt(keeper.userId) > 0)
          .map((keeper: any) => ({
            userId: toInt(keeper.userId),
            username: toText(keeper.username),
            profilePicUrl: keeper.profilePicUrl || null,
            appointedAt: toInt(keeper.appointedAt)
          }))
      : [],
    maxCoKeepers: toInt(raw.maxCoKeepers, getMaxCoKeepersForLevel(level)),
    memberTitles:
      raw.memberTitles && typeof raw.memberTitles === 'object'
        ? Object.fromEntries(
            Object.entries(raw.memberTitles).filter(
              ([, title]) => typeof title === 'string' && title
            )
          ) as Record<string, string>
        : {},
    activePoll: normalizePoll(raw.activePoll),
    commentMeta:
      raw.commentMeta && typeof raw.commentMeta === 'object'
        ? raw.commentMeta
        : {},
    showcaseBuild:
      raw.showcaseBuild && toInt(raw.showcaseBuild.id) > 0
        ? {
            id: toInt(raw.showcaseBuild.id),
            title: toText(raw.showcaseBuild.title),
            description: raw.showcaseBuild.description || null,
            thumbnailUrl: raw.showcaseBuild.thumbnailUrl || null,
            username: raw.showcaseBuild.username || null
          }
        : null,
    chronicle:
      raw.chronicle && typeof raw.chronicle === 'object'
        ? {
            foundedAt: toInt(raw.chronicle.foundedAt),
            totalReplies: toInt(raw.chronicle.totalReplies),
            uniqueRegulars: toInt(raw.chronicle.uniqueRegulars),
            topRegulars: Array.isArray(raw.chronicle.topRegulars)
              ? raw.chronicle.topRegulars
              : []
          }
        : null,
    viewerRole,
    respecAvailableAt:
      raw.respecAvailableAt === null || raw.respecAvailableAt === undefined
        ? null
        : toInt(raw.respecAvailableAt)
  };
}

function normalizePoll(raw: any): SparkForumPoll | null {
  if (!raw || typeof raw !== 'object' || toInt(raw.id) <= 0) return null;
  const options = Array.isArray(raw.options) ? raw.options.map(toText) : [];
  const counts = options.map((_: string, index: number) =>
    Math.max(0, toInt(raw.counts?.[index]))
  );
  const viewerOptionIndex =
    raw.viewerOptionIndex === null || raw.viewerOptionIndex === undefined
      ? null
      : toInt(raw.viewerOptionIndex);
  return {
    id: toInt(raw.id),
    question: toText(raw.question),
    options,
    counts,
    totalVotes: Math.max(
      0,
      toInt(
        raw.totalVotes,
        counts.reduce((sum: number, count: number) => sum + count, 0)
      )
    ),
    isOpen: raw.isOpen !== false,
    viewerOptionIndex,
    createdAt: toInt(raw.createdAt)
  };
}

export function getCommentMeta(
  state: SubjectSparkForumState | null | undefined,
  commentId: number
): SparkForumCommentMeta | null {
  return state?.commentMeta?.[String(commentId)] || null;
}

export function getPollPercent(poll: SparkForumPoll, index: number) {
  if (!poll.totalVotes) return 0;
  return Math.round(((poll.counts[index] || 0) / poll.totalVotes) * 100);
}

/* ------------------------------------------------------------------ */
/* Input helpers for the controls                                       */
/* ------------------------------------------------------------------ */

export const SPARK_FORUM_SLUG_PATTERN = /^[a-z0-9-]{1,24}$/;

// ASCII slug of a label, or '' when nothing ASCII survives (e.g. '팬아트').
export function slugifySparkId(label: string) {
  return label
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '');
}

// Gives every item a valid, unique id while keeping its label untouched.
// Saved ids are kept (replies are tagged with them); new items get an ASCII
// slug of the label, and labels with no ASCII (Korean, emoji…) get
// `${prefix}-N`. Deterministic for the same list.
export function assignSparkSlugIds<T extends { id: string; label: string }>(
  items: T[],
  prefix: 'flair' | 'board'
): T[] {
  const taken = new Set<string>();
  const keep = items.map((item) => {
    const id = item.id || '';
    if (SPARK_FORUM_SLUG_PATTERN.test(id) && !taken.has(id)) {
      taken.add(id);
      return true;
    }
    return false;
  });
  return items.map((item, index) => {
    if (keep[index]) return item;
    const base = slugifySparkId(item.label);
    let id = base;
    if (!id || taken.has(id)) {
      const stem = base || prefix;
      for (let n = base ? 2 : 1; ; n++) {
        const suffix = `-${n}`;
        id = `${stem.slice(0, 24 - suffix.length).replace(/-+$/g, '')}${suffix}`;
        if (!taken.has(id)) break;
      }
    }
    taken.add(id);
    return { ...item, id };
  });
}

// Length as the API counts it (code points), so emoji are not double-counted.
export function sparkTextLength(text: string) {
  return Array.from(text.normalize('NFC').trim()).length;
}

/* ------------------------------------------------------------------ */
/* Canonical endpoints                                                  */
/* ------------------------------------------------------------------ */

export type SparkForumAction =
  | { type: 'load' }
  | { type: 'unlockPerk'; perkId: SparkForumPerkId }
  | { type: 'respec' }
  | { type: 'updateSettings'; settings: SparkForumSettingsPatch }
  | { type: 'addCoKeeper'; username: string }
  | { type: 'removeCoKeeper'; userId: number }
  | { type: 'updateMemberTitle'; userId: number; title: string }
  | {
      type: 'updateCommentMeta';
      commentId: number;
      meta: SparkForumCommentMetaPatch;
    }
  | { type: 'createPoll'; question: string; options: string[] }
  | { type: 'closePoll'; pollId: number }
  | { type: 'votePoll'; pollId: number; optionIndex: number };

export interface SparkForumRequestSpec {
  method: 'get' | 'post' | 'put' | 'delete';
  path: string;
  body?: Record<string, unknown>;
}

export function getSparkForumRequestSpec(
  subjectId: number,
  action: SparkForumAction
): SparkForumRequestSpec {
  const base = `/content/subject/${toInt(subjectId)}/spark-forum`;
  switch (action.type) {
    case 'load':
      return { method: 'get', path: base };
    case 'unlockPerk':
      return {
        method: 'post',
        path: `${base}/perks/unlock`,
        body: { perkId: action.perkId }
      };
    case 'respec':
      return { method: 'post', path: `${base}/perks/respec`, body: {} };
    case 'updateSettings':
      return {
        method: 'put',
        path: `${base}/settings`,
        body: { ...action.settings }
      };
    case 'addCoKeeper':
      return {
        method: 'post',
        path: `${base}/co-keepers`,
        body: { username: action.username.trim() }
      };
    case 'removeCoKeeper':
      return {
        method: 'delete',
        path: `${base}/co-keepers/${toInt(action.userId)}`
      };
    case 'updateMemberTitle':
      return {
        method: 'put',
        path: `${base}/titles/${toInt(action.userId)}`,
        body: { title: action.title.trim() }
      };
    case 'updateCommentMeta':
      return {
        method: 'put',
        path: `${base}/comments/${toInt(action.commentId)}`,
        body: { ...action.meta }
      };
    case 'createPoll':
      return {
        method: 'post',
        path: `${base}/polls`,
        body: {
          question: action.question.trim(),
          options: action.options.map((option) => option.trim())
        }
      };
    case 'closePoll':
      return {
        method: 'post',
        path: `${base}/polls/${toInt(action.pollId)}/close`,
        body: {}
      };
    case 'votePoll':
      return {
        method: 'post',
        path: `${base}/polls/${toInt(action.pollId)}/vote`,
        body: { optionIndex: toInt(action.optionIndex) }
      };
  }
}

/* ------------------------------------------------------------------ */
/* Response ordering                                                    */
/* ------------------------------------------------------------------ */

export interface SparkForumTicket {
  epoch: number;
  seq: number;
}

// Decides whether a canonical { sparkForum } answer may replace the state.
// - epoch: bumped whenever the Subject or the signed-in viewer changes, so
//   an answer for a previous viewer or Subject (A -> B -> A included) is
//   always dropped.
// - seq: monotonic, taken when a request is SENT. An answer older than the
//   newest applied one is dropped, so a late GET never overwrites a newer
//   mutation result.
export function createSparkForumResponseGate() {
  let epoch = 0;
  let seq = 0;
  let applied = 0;
  return {
    get epoch() {
      return epoch;
    },
    nextSession() {
      epoch += 1;
      applied = seq;
      return epoch;
    },
    begin(): SparkForumTicket {
      seq += 1;
      return { epoch, seq };
    },
    isCurrent(sessionEpoch: number) {
      return sessionEpoch === epoch;
    },
    accept(ticket: SparkForumTicket) {
      if (ticket.epoch !== epoch || ticket.seq <= applied) return false;
      applied = ticket.seq;
      return true;
    }
  };
}

// Runs mutations one at a time in call order, so the server applies them in
// the order the member made them and the last answer is the newest state.
// reset() starts a fresh chain (new Subject / viewer) without waiting on
// requests from the previous session.
export function createSparkMutationQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    run<T>(task: () => Promise<T>): Promise<T> {
      const next = tail.then(task, task);
      tail = next.catch(() => undefined);
      return next;
    },
    reset() {
      tail = Promise.resolve();
    }
  };
}
