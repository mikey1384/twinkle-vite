const MOBILE_MAX_WIDTH_PX = 767;
const MOBILE_MEDIA_QUERY = `(max-width: ${MOBILE_MAX_WIDTH_PX}px)`;
const GOLD_MOBILE_PAGE_BG = 'rgba(245, 245, 255, 1)';
const MOBILE_BG_AMPLIFY = 2;

let pageBgMediaCleanup: (() => void) | null = null;

function parseRgba(rgba: string) {
  const match = rgba.match(
    /rgba\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/i
  );
  if (!match) return null;
  const [, r, g, b, a] = match;
  return {
    r: Number(r),
    g: Number(g),
    b: Number(b),
    a: Number(a)
  };
}

function amplifyBackground(base: string, factor: number) {
  const color = parseRgba(base);
  if (!color) return base;
  const adjust = (channel: number) => {
    const delta = 255 - channel;
    return Math.max(0, Math.min(255, Math.round(255 - delta * factor)));
  };
  return `rgba(${adjust(color.r)}, ${adjust(color.g)}, ${adjust(color.b)}, ${
    color.a
  })`;
}

export type ThemeName =
  | 'logoBlue'
  | 'green'
  | 'orange'
  | 'rose'
  | 'pink'
  | 'purple'
  | 'black'
  | 'red'
  | 'darkBlue'
  | 'vantaBlack'
  | 'gold'
  | 'platinum';

export interface GeneralPack {
  bg: string;
  disabledBg: string;
  hoverBg: string;
  text: string;
  border: string;
  disabledBorder: string;
  rewardStatusBg: string;
  rewardStatusGradient: string;
  perfectStarColor: string;
}

export interface ChatPack {
  bg: string;
  titleBg: string;
  hoverBg: string;
  hoverTitleBg: string;
  text: string;
  border: string;
}

export interface PagePack {
  bg: string; // body/page background
}

export interface AccentPack {
  accent: string;
  hover: string;
  press: string;
  lip: string;
  fg: string;
  ink: string;
  tint: string;
  tintHover: string;
  border: string;
  ring: string;
  // Cross-branch partner (Mikey 12-08): where the profile color itself would
  // feel spammy, use a harmonious color from a different hue family instead of
  // a lighter/darker shade of the profile color.
  partner: string;
  partnerHover: string;
  partnerInk: string;
  partnerTint: string;
  partnerTintHover: string;
  partnerBorder: string;
  partnerRing: string;
  tabInk?: string;
  // Button words on the pale tint or white, where the theme's own ink is too
  // light to read
  buttonInk?: string;
}

type PartnerPack = Pick<
  AccentPack,
  | 'partner'
  | 'partnerHover'
  | 'partnerInk'
  | 'partnerTint'
  | 'partnerTintHover'
  | 'partnerBorder'
  | 'partnerRing'
>;

const OCEAN_BLUE_PARTNER: PartnerPack = {
  partner: '#1d63c6',
  partnerHover: '#1752a6',
  partnerInk: '#1d63c6',
  partnerTint: '#eef5ff',
  partnerTintHover: '#dbeafe',
  partnerBorder: '#c5dcff',
  partnerRing: 'rgba(29, 99, 198, 0.20)'
};
const TEAL_PARTNER: PartnerPack = {
  partner: '#0d9488',
  partnerHover: '#0f766e',
  partnerInk: '#0f766e',
  partnerTint: '#f0fdfa',
  partnerTintHover: '#ccfbf1',
  partnerBorder: '#99f6e4',
  partnerRing: 'rgba(13, 148, 136, 0.20)'
};
const TWINKLE_BLUE_PARTNER: PartnerPack = {
  partner: '#418ceb',
  partnerHover: '#327ad9',
  partnerInk: '#2563eb',
  partnerTint: '#eef5ff',
  partnerTintHover: '#dbeafe',
  partnerBorder: '#bfdbfe',
  partnerRing: 'rgba(65, 140, 235, 0.20)'
};
const COBALT_PARTNER: PartnerPack = {
  partner: '#2563eb',
  partnerHover: '#1d4ed8',
  partnerInk: '#1d4ed8',
  partnerTint: '#eff6ff',
  partnerTintHover: '#dbeafe',
  partnerBorder: '#bfdbfe',
  partnerRing: 'rgba(37, 99, 235, 0.20)'
};
const INDIGO_PARTNER: PartnerPack = {
  partner: '#4f46e5',
  partnerHover: '#4338ca',
  partnerInk: '#4338ca',
  partnerTint: '#eef2ff',
  partnerTintHover: '#e0e7ff',
  partnerBorder: '#c7d2fe',
  partnerRing: 'rgba(79, 70, 229, 0.20)'
};

export interface ThemeTokens {
  general: GeneralPack;
  chat: ChatPack;
  page: PagePack;
}

export const themeAccentRegistry: Record<ThemeName, AccentPack> = {
  logoBlue: {
    accent: '#418ceb',
    hover: '#327ad9',
    press: '#2a6fc9',
    lip: '#2563b8',
    fg: '#ffffff',
    ink: '#418ceb',
    tint: '#eaf3fe',
    tintHover: '#dbeafe',
    border: '#bfdbfe',
    ring: 'rgba(65, 140, 235, 0.22)',
    ...TEAL_PARTNER
  },
  green: {
    accent: '#28b62c',
    hover: '#209a24',
    press: '#1b851f',
    lip: '#177a1b',
    fg: '#ffffff',
    ink: '#28b62c',
    buttonInk: '#177a1b',
    tint: '#eaf8eb',
    tintHover: '#dcfce7',
    border: '#bbf7d0',
    ring: 'rgba(40, 182, 44, 0.22)',
    ...TWINKLE_BLUE_PARTNER
  },
  orange: {
    accent: '#ff8c00',
    hover: '#e07600',
    press: '#cc6a00',
    lip: '#b85d00',
    fg: '#ffffff',
    ink: '#ff8c00',
    buttonInk: '#b85d00',
    tint: '#fff7ed',
    tintHover: '#ffedd5',
    border: '#fed7aa',
    ring: 'rgba(255, 140, 0, 0.22)',
    ...OCEAN_BLUE_PARTNER
  },
  pink: {
    accent: '#ec4899',
    hover: '#db2777',
    press: '#c61d68',
    lip: '#be185d',
    fg: '#ffffff',
    ink: '#ec4899',
    tint: '#fdf2f8',
    tintHover: '#fce7f3',
    border: '#fbcfe8',
    ring: 'rgba(236, 72, 153, 0.22)',
    ...COBALT_PARTNER,
    tabInk: '#ec4899'
  },
  black: {
    accent: '#1e293b',
    hover: '#0f172a',
    press: '#090f1d',
    lip: '#020617',
    fg: '#ffffff',
    ink: '#1e293b',
    tint: '#f1f5f9',
    tintHover: '#e2e8f0',
    border: '#cbd5e1',
    ring: 'rgba(30, 41, 59, 0.20)',
    ...TWINKLE_BLUE_PARTNER
  },
  rose: {
    accent: '#df0066',
    hover: '#c7005b',
    press: '#b00050',
    lip: '#9c0047',
    fg: '#ffffff',
    ink: '#df0066',
    tint: '#fff1f7',
    tintHover: '#ffe4ef',
    border: '#fbcfe0',
    ring: 'rgba(223, 0, 102, 0.20)',
    ...INDIGO_PARTNER,
    tabInk: '#ec4899'
  },
  purple: {
    accent: '#8b2be2',
    hover: '#7920cb',
    press: '#6b1cb6',
    lip: '#5f17a3',
    fg: '#ffffff',
    ink: '#8b2be2',
    tint: '#f5f0ff',
    tintHover: '#ede9fe',
    border: '#ddd6fe',
    ring: 'rgba(139, 43, 226, 0.20)',
    ...TEAL_PARTNER
  },
  darkBlue: {
    accent: '#0046c3',
    hover: '#0039a3',
    press: '#00318c',
    lip: '#002a7a',
    fg: '#ffffff',
    ink: '#0046c3',
    tint: '#eef3ff',
    tintHover: '#dbeafe',
    border: '#c7d7fe',
    ring: 'rgba(0, 70, 195, 0.20)',
    ...TEAL_PARTNER
  },
  vantaBlack: {
    accent: '#09090b',
    hover: '#18181b',
    press: '#000000',
    lip: '#000000',
    fg: '#ffffff',
    ink: '#09090b',
    tint: '#f4f4f5',
    tintHover: '#e4e4e7',
    border: '#d4d4d8',
    ring: 'rgba(9, 9, 11, 0.20)',
    ...TWINKLE_BLUE_PARTNER
  },
  red: {
    accent: '#e53935',
    hover: '#cc2c28',
    press: '#b82420',
    lip: '#a61f1c',
    fg: '#ffffff',
    ink: '#e53935',
    tint: '#fef2f2',
    tintHover: '#fee2e2',
    border: '#fecaca',
    ring: 'rgba(229, 57, 53, 0.20)',
    ...COBALT_PARTNER
  },
  gold: {
    accent: '#ffd700',
    hover: '#e6c300',
    press: '#d4b000',
    lip: '#cca300',
    // white on gold is unreadable (1.4:1); this ink is 11:1
    fg: '#1b2333',
    ink: '#e5a800',
    buttonInk: '#8a6100',
    tint: '#fffbe6',
    tintHover: '#fef3c7',
    border: '#f5d042',
    ring: 'rgba(255, 215, 0, 0.30)',
    ...TWINKLE_BLUE_PARTNER
  },
  platinum: {
    accent: '#687280',
    hover: '#545d6a',
    press: '#48505c',
    lip: '#3e4652',
    fg: '#ffffff',
    ink: '#3e4652',
    tint: '#f1f4f8',
    tintHover: '#e2e8f0',
    border: '#cfd6e0',
    ring: 'rgba(104, 114, 128, 0.22)',
    ...TWINKLE_BLUE_PARTNER
  }
};

export function getThemeAccentVars(theme: ThemeName): Record<string, string> {
  const a = themeAccentRegistry[theme] || themeAccentRegistry.logoBlue;
  return {
    '--tw-accent': a.accent,
    '--tw-accent-hover': a.hover,
    '--tw-accent-press': a.press,
    '--tw-accent-lip': a.lip,
    '--tw-accent-fg': a.fg,
    '--tw-accent-ink': a.ink,
    '--tw-accent-button-ink': a.buttonInk || a.ink,
    '--tw-accent-tint': a.tint,
    '--tw-accent-tint-hover': a.tintHover,
    '--tw-accent-border': a.border,
    '--tw-accent-ring': a.ring,
    '--tw-partner': a.partner,
    '--tw-partner-hover': a.partnerHover,
    '--tw-partner-ink': a.partnerInk,
    '--tw-partner-tint': a.partnerTint,
    '--tw-partner-tint-hover': a.partnerTintHover,
    '--tw-partner-border': a.partnerBorder,
    '--tw-partner-ring': a.partnerRing,
    '--tw-tab-ink': a.tabInk || a.partnerInk
  };
}

export interface RoleToken {
  color?: string;
  opacity?: number;
  shadow?: string;
}

export type RoleTokens = Record<string, RoleToken>;

export const strongColors = ['rose', 'red', 'purple'] as const;
const strongColorSet = new Set<string>(strongColors);

function isStrongColor(color: ThemeName): boolean {
  return strongColorSet.has(color);
}

export const themeRegistry: Record<ThemeName, ThemeTokens> = {
  logoBlue: {
    general: {
      bg: 'rgba(65, 140, 235, 1)',
      disabledBg: 'rgba(65, 140, 235, 0.5)',
      hoverBg: 'rgba(53, 122, 189, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(40, 90, 156, 1)',
      disabledBorder: 'rgba(48, 102, 190, 0.5)',
      rewardStatusBg: 'rgba(5, 75, 160, 0.5)',
      rewardStatusGradient: 'rgba(205, 210, 255, 0.1)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(229, 239, 255, 0.1)',
      titleBg: 'rgba(229, 239, 255, 0.5)',
      hoverBg: 'rgba(229, 239, 255, 0.2)',
      hoverTitleBg: 'rgba(229, 239, 255, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(179, 194, 255, 1)'
    },
    page: { bg: 'rgba(250,250,253, 1)' }
  },
  green: {
    general: {
      bg: 'rgba(40, 182, 44, 1)',
      disabledBg: 'rgba(40, 182, 44, 0.5)',
      hoverBg: 'rgba(35, 138, 38, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(26, 109, 26, 1)',
      disabledBorder: 'rgba(31, 126, 29, 0.5)',
      rewardStatusBg: 'rgba(35, 138, 38, 0.5)',
      rewardStatusGradient: 'rgba(205, 255, 210, 0.1)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(233, 245, 233, 0.1)',
      titleBg: 'rgba(233, 245, 233, 0.5)',
      hoverBg: 'rgba(233, 245, 233, 0.2)',
      hoverTitleBg: 'rgba(233, 245, 233, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(183, 205, 183, 1)'
    },
    page: { bg: 'rgba(248, 250, 252, 1)' }
  },
  orange: {
    general: {
      bg: 'rgba(255, 140, 0, 1)',
      disabledBg: 'rgba(255, 140, 0, 0.5)',
      hoverBg: 'rgba(230, 126, 0, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(184, 96, 0, 1)',
      disabledBorder: 'rgba(204, 112, 0, 0.5)',
      rewardStatusBg: 'rgba(204, 102, 0, 0.5)',
      rewardStatusGradient: 'rgba(255, 235, 210, 0.12)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(255, 243, 224, 0.1)',
      titleBg: 'rgba(255, 243, 224, 0.5)',
      hoverBg: 'rgba(255, 243, 224, 0.2)',
      hoverTitleBg: 'rgba(255, 243, 224, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(255, 220, 160, 1)'
    },
    page: { bg: 'rgba(248, 250, 252, 1)' }
  },
  rose: {
    general: {
      bg: 'rgba(223, 0, 102, 1)',
      disabledBg: 'rgba(223, 0, 102, 0.5)',
      hoverBg: 'rgba(194, 0, 88, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(153, 0, 70, 1)',
      disabledBorder: 'rgba(194, 0, 88, 0.5)',
      rewardStatusBg: 'rgba(194, 0, 88, 0.5)',
      rewardStatusGradient: 'rgba(255, 255, 255, 0.1)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(255, 230, 240, 0.1)',
      titleBg: 'rgba(255, 230, 240, 0.5)',
      hoverBg: 'rgba(255, 230, 240, 0.2)',
      hoverTitleBg: 'rgba(255, 230, 240, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(255, 180, 200, 1)'
    },
    page: { bg: 'rgba(248, 250, 252, 1)' }
  },
  pink: {
    general: {
      bg: 'rgba(255, 105, 180, 1)',
      disabledBg: 'rgba(255, 105, 180, 0.5)',
      hoverBg: 'rgba(255, 92, 161, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(255, 76, 139, 1)',
      disabledBorder: 'rgba(255, 92, 161, 0.5)',
      rewardStatusBg: 'rgba(255, 92, 161, 0.5)',
      rewardStatusGradient: 'rgba(255, 255, 255, 0.1)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(255, 235, 245, 0.1)',
      titleBg: 'rgba(255, 235, 245, 0.5)',
      hoverBg: 'rgba(255, 235, 245, 0.2)',
      hoverTitleBg: 'rgba(255, 235, 245, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(255, 215, 225, 1)'
    },
    page: { bg: 'rgba(248, 250, 252, 1)' }
  },
  purple: {
    general: {
      bg: 'rgba(139, 43, 226, 1)',
      disabledBg: 'rgba(139, 43, 226, 0.5)',
      hoverBg: 'rgba(121, 32, 203, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(95, 23, 163, 1)',
      disabledBorder: 'rgba(121, 32, 203, 0.5)',
      rewardStatusBg: 'rgba(121, 32, 203, 0.5)',
      rewardStatusGradient: 'rgba(255, 255, 255, 0.1)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(237, 224, 255, 0.1)',
      titleBg: 'rgba(237, 224, 255, 0.5)',
      hoverBg: 'rgba(237, 224, 255, 0.2)',
      hoverTitleBg: 'rgba(237, 224, 255, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(217, 204, 255, 1)'
    },
    page: { bg: 'rgba(248, 250, 252, 1)' }
  },
  black: {
    general: {
      bg: 'rgba(30, 41, 59, 1)',
      disabledBg: 'rgba(30, 41, 59, 0.5)',
      hoverBg: 'rgba(15, 23, 42, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(2, 6, 23, 1)',
      disabledBorder: 'rgba(30, 41, 59, 0.5)',
      rewardStatusBg: 'rgba(30, 41, 59, 0.5)',
      rewardStatusGradient: 'rgba(255, 255, 255, 0.1)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(232, 232, 232, 0.1)',
      titleBg: 'rgba(232, 232, 232, 0.5)',
      hoverBg: 'rgba(232, 232, 232, 0.2)',
      hoverTitleBg: 'rgba(232, 232, 232, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(192, 192, 192, 1)'
    },
    page: { bg: 'rgba(245, 247, 250, 1)' }
  },
  red: {
    general: {
      bg: 'rgba(229, 57, 53, 1)',
      disabledBg: 'rgba(229, 57, 53, 0.5)',
      hoverBg: 'rgba(204, 44, 40, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(166, 31, 28, 1)',
      disabledBorder: 'rgba(204, 44, 40, 0.5)',
      rewardStatusBg: 'rgba(204, 44, 40, 0.5)',
      rewardStatusGradient: 'rgba(255, 255, 255, 0.1)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(255, 204, 204, 0.1)',
      titleBg: 'rgba(255, 204, 204, 0.5)',
      hoverBg: 'rgba(255, 204, 204, 0.2)',
      hoverTitleBg: 'rgba(255, 204, 204, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(255, 164, 164, 1)'
    },
    page: { bg: 'rgba(248, 250, 252, 1)' }
  },
  darkBlue: {
    general: {
      bg: 'rgba(0, 70, 195, 1)',
      disabledBg: 'rgba(0, 70, 195, 0.5)',
      hoverBg: 'rgba(0, 57, 163, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(0, 42, 122, 1)',
      disabledBorder: 'rgba(0, 57, 163, 0.5)',
      rewardStatusBg: 'rgba(0, 57, 163, 0.5)',
      rewardStatusGradient: 'rgba(205, 225, 255, 0.1)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(224, 232, 255, 0.1)',
      titleBg: 'rgba(224, 232, 255, 0.5)',
      hoverBg: 'rgba(224, 232, 255, 0.2)',
      hoverTitleBg: 'rgba(224, 232, 255, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(184, 192, 255, 1)'
    },
    page: { bg: 'rgba(248, 248, 248, 1)' }
  },
  vantaBlack: {
    general: {
      // Premium ultra‑black accents (not dark mode overall)
      bg: 'rgba(0, 0, 0, 1)',
      disabledBg: 'rgba(0, 0, 0, 0.5)',
      hoverBg: 'rgba(16, 16, 16, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(20, 20, 20, 1)',
      disabledBorder: 'rgba(32, 32, 32, 0.5)',
      rewardStatusBg: 'rgba(0, 0, 0, 0.7)',
      rewardStatusGradient: 'rgba(255, 255, 255, 0.08)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(232, 232, 232, 0.1)',
      titleBg: 'rgba(232, 232, 232, 0.5)',
      hoverBg: 'rgba(232, 232, 232, 0.2)',
      hoverTitleBg: 'rgba(232, 232, 232, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(192, 192, 192, 1)'
    },
    page: { bg: 'rgba(248, 250, 252, 1)' }
  },
  gold: {
    general: {
      bg: 'rgba(255, 215, 0, 1)',
      disabledBg: 'rgba(255, 215, 0, 0.5)',
      hoverBg: 'rgba(230, 195, 0, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(204, 163, 0, 1)',
      disabledBorder: 'rgba(230, 195, 0, 0.5)',
      rewardStatusBg: 'rgba(204, 163, 0, 0.5)',
      rewardStatusGradient: 'rgba(255, 248, 220, 0.15)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(255, 248, 224, 0.1)',
      titleBg: 'rgba(255, 248, 224, 0.5)',
      hoverBg: 'rgba(255, 248, 224, 0.2)',
      hoverTitleBg: 'rgba(255, 248, 224, 1)',
      text: 'rgba(50, 50, 50, 1)',
      border: 'rgba(209, 170, 0, 1)'
    },
    page: { bg: 'rgba(248, 250, 252, 1)' }
  },
  // Platinum (100M XP, the final theme): cool graphite steel on silver-white.
  platinum: {
    general: {
      bg: 'rgba(104, 114, 128, 1)',
      disabledBg: 'rgba(104, 114, 128, 0.5)',
      hoverBg: 'rgba(84, 93, 106, 1)',
      text: 'rgba(255, 255, 255, 1)',
      border: 'rgba(78, 87, 100, 1)',
      disabledBorder: 'rgba(104, 114, 128, 0.5)',
      rewardStatusBg: 'rgba(84, 93, 106, 0.55)',
      rewardStatusGradient: 'rgba(240, 243, 247, 0.16)',
      perfectStarColor: 'rgba(255, 215, 0, 1)'
    },
    chat: {
      bg: 'rgba(232, 236, 241, 0.12)',
      titleBg: 'rgba(232, 236, 241, 0.55)',
      hoverBg: 'rgba(232, 236, 241, 0.25)',
      hoverTitleBg: 'rgba(232, 236, 241, 1)',
      text: 'rgba(40, 45, 52, 1)',
      border: 'rgba(170, 178, 189, 1)'
    },
    page: { bg: 'rgba(246, 247, 249, 1)' }
  }
};

function buildThemeRoles(color: ThemeName): RoleTokens {
  const pickColor = (options: Record<string, string>, fallback: string) =>
    options[color] ?? fallback;
  const pickNumber = (options: Record<string, number>, fallback: number) =>
    options[color] ?? fallback;

  return {
    abort: { color: 'darkerGray' },
    action: {
      color: pickColor(
        {
          green: 'logoBlue',
          orange: 'pinkOrange',
          rose: 'cranberry',
          purple: 'purple',
          black: 'darkOceanBlue',
          red: 'magenta',
          darkBlue: 'armyGreen',
          vantaBlack: 'vantaBlack',
          platinum: 'darkPlatinum'
        },
        'green'
      )
    },
    active: { color: pickColor({ green: 'pinkOrange' }, 'green') },
    alert: { color: 'gold' },
    alreadyPostedByOtherUser: { color: 'red' },
    alreadyPostedByThisUser: { color: 'blue' },
    background: {
      color: pickColor(
        { gold: 'whiteBlueGray', platinum: 'whiteBlueGray' },
        'whiteGray'
      )
    },
    button: {
      color: pickColor({ gold: 'brownOrange', vantaBlack: 'vantaBlack' }, color)
    },
    buttonHovered: { color: pickColor({ gold: 'gold' }, color) },
    byUserIndicator: {
      color: pickColor({ gold: 'darkGold' }, color),
      opacity: 0.1
    },
    byUserIndicatorText: {
      color: pickColor({ gold: 'darkGold' }, color),
      shadow: ''
    },
    carousel: { color },
    carouselProgress: { color: 'logoBlue' },
    carouselProgressComplete: { color: 'blue' },
    chatFlatButton: {
      color: pickColor({ gold: 'brownOrange' }, color),
      opacity: pickNumber({ gold: 1 }, 0.8)
    },
    chatFlatButtonHovered: {
      color: pickColor({ gold: 'gold' }, color)
    },
    chatFlatButtonText: {
      color: 'white',
      shadow: pickColor({ gold: 'darkBrownOrange' }, '')
    },
    chatGroup: { color: pickColor({ gold: 'pinkOrange' }, 'logoBlue') },
    chatInvitation: { color: pickColor({ gold: 'darkGold' }, color) },
    chatTopic: { color: pickColor({ gold: 'brownOrange' }, color) },
    chatUnread: {
      color: pickColor(
        {
          green: 'lightYellowGreen',
          rose: 'cranberry',
          red: 'redOrange',
          black: 'black',
          vantaBlack: 'black',
          gold: 'logoBlue',
          platinum: 'darkPlatinum'
        },
        color
      )
    },
    content: {
      color: pickColor(
        {
          green: 'logoBlue',
          orange: 'pinkOrange',
          rose: 'cranberry',
          pink: 'passionFruit',
          purple: 'purple',
          black: 'darkOceanBlue',
          red: 'magenta',
          darkBlue: 'armyGreen',
          vantaBlack: 'vantaBlack',
          platinum: 'darkPlatinum'
        },
        'green'
      )
    },
    cover: { color },
    coverText: {
      color: pickColor({ platinum: 'darkPlatinum' }, 'white'),
      // white on gold needs a deep outline to read; a light orange one didn't
      shadow: pickColor({ gold: 'brown' }, '')
    },
    todayProgressText: {
      color,
      shadow: pickColor({ gold: 'darkGold' }, '')
    },
    danger: {
      color: pickColor(
        {
          red: 'darkRed',
          vantaBlack: 'black',
          gold: 'magenta'
        },
        'rose'
      )
    },
    done: { color: 'blue' },
    draw: { color: 'logoBlue' },
    fail: { color: 'black' },
    filter: {
      color: pickColor(
        {
          gold: 'darkerGray',
          platinum: 'darkPlatinum'
        },
        color
      ),
      opacity: 1
    },
    filterText: {
      color: 'white',
      shadow: pickColor({ gold: 'darkBrownOrange' }, '')
    },
    invertedFilterActive: { color },
    filterActive: {
      color: pickColor(
        {
          gold: 'darkerGray',
          vantaBlack: 'vantaBlack',
          platinum: 'darkPlatinum'
        },
        color
      )
    },
    generalChat: {
      color: pickColor(
        {
          black: 'black',
          vantaBlack: 'vantaBlack',
          gold: 'logoBlue',
          platinum: 'darkPlatinum'
        },
        color
      )
    },
    grammarGameScorePerfect: { color: 'brownOrange' },
    grammarGameScoreS: { color: 'gold' },
    grammarGameScoreA: { color: 'magenta' },
    grammarGameScoreB: { color: 'orange' },
    grammarGameScoreC: { color: 'pink' },
    grammarGameScoreD: { color: 'logoBlue' },
    grammarGameScoreF: { color: 'gray' },
    header: { color: 'white' },
    homeMenuItemActive: {
      color: pickColor({ vantaBlack: 'vantaBlack' }, color)
    },
    info: {
      color: pickColor(
        {
          green: 'yellowGreen',
          orange: 'lightOrange',
          rose: 'pastelPink',
          pink: 'pink',
          purple: 'lightPurple',
          black: 'logoBlue',
          red: 'lightRed',
          darkBlue: 'oceanBlue',
          vantaBlack: 'oceanBlue',
          gold: 'lightOrange',
          platinum: 'platinum'
        },
        'lightOceanBlue'
      )
    },
    itemSelected: {
      color,
      opacity: isStrongColor(color) ? 0.7 : 0.8
    },
    level1: { color: 'logoBlue' },
    level2: { color: 'pink' },
    level3: { color: 'orange' },
    level4: { color: 'magenta' },
    level5: { color: 'gold' },
    likeButton: {
      color: pickColor(
        {
          green: 'yellowGreen',
          rose: 'skyBlue',
          red: 'pinkOrange',
          gold: 'lightOceanBlue'
        },
        'lightBlue'
      )
    },
    likeButtonPressed: {
      color: pickColor(
        {
          green: 'darkYellowGreen',
          rose: 'oceanBlue',
          red: 'passionFruit'
        },
        'logoBlue'
      )
    },
    link: {
      color: pickColor(
        {
          green: 'fernGreen',
          orange: 'darkOceanBlue',
          rose: 'darkOceanBlue',
          pink: 'oceanBlue',
          black: 'blueGray',
          vantaBlack: 'darkerOceanBlue',
          gold: 'oceanBlue'
        },
        'blue'
      )
    },
    listItemMarker: { color: 'darkerGray' },
    loadMoreButton: {
      color: pickColor(
        {
          green: 'lightYellowGreen',
          orange: 'lighterOrange',
          rose: 'passionFruit',
          pink: 'pastelPink',
          purple: 'lightPurple',
          black: 'darkGray',
          red: 'lightRed',
          darkBlue: 'lightOceanBlue',
          vantaBlack: 'black',
          gold: 'lightOceanBlue',
          platinum: 'darkPlatinum'
        },
        'lightBlue'
      )
    },
    login: { color: 'green' },
    logoTwin: { color: 'logoBlue' },
    logoKle: { color: pickColor({ gold: 'darkGold' }, 'logoGreen') },
    mention: {
      color: pickColor({ pink: 'orange', gold: 'magenta' }, 'passionFruit')
    },
    mission: { color: 'orange' },
    myCollection: { color, shadow: pickColor({ gold: 'darkBrownOrange' }, '') },
    profilePanel: { color },
    progressBar: {
      color: pickColor(
        { green: 'yellowGreen', vantaBlack: 'vantaBlack' },
        color
      )
    },
    reactionButton: { color, opacity: 0.2 },
    recommendation: {
      color: 'orange'
    },
    reward: {
      color: pickColor(
        {
          green: 'pinkOrange',
          orange: 'pastelPink',
          pink: 'strongPink',
          red: 'strongPink',
          rose: 'strongPink',
          purple: 'strongPink',
          darkBlue: 'strongPink'
        },
        'pink'
      )
    },
    rewardLevelForm: { color, opacity: isStrongColor(color) ? 0.9 : 1 },
    rewardableRecommendation: { color, opacity: 0.1 },
    search: { color, shadow: pickColor({ gold: 'darkBrownOrange' }, '') },
    sectionPanel: { color },
    // Accent for shared AI prompt surfaces (feed prompt cards, prompt embeds).
    // The neutral themes get a colored stand-in instead of their own color:
    // grey/black would put the surface back to the flat look this role exists
    // to replace, and gold on white is unreadable.
    sharedPrompt: {
      color: pickColor(
        {
          black: 'darkOceanBlue',
          vantaBlack: 'darkBlue',
          gold: 'brownOrange',
          platinum: 'darkOceanBlue'
        },
        color
      )
    },
    sectionPanelText: {
      color: pickColor({ gold: 'darkGold', platinum: 'darkPlatinum' }, color),
      shadow: pickColor({ gold: 'darkBrownOrange' }, '')
    },
    showMeAnotherSubjectButton: { color: 'green' },
    showMeAnotherPostButton: { color: 'green' },
    skeuomorphicDisabled: { color, opacity: 0.2 },
    spinner: { color },
    cloneProgress: { color },
    statusMsgLink: {
      color: pickColor({ orange: 'yellow', red: 'yellow' }, 'gold')
    },
    statusMsgListItemMarker: {
      color: pickColor({ ivory: 'darkerGray' }, 'white')
    },
    success: { color: 'green' },
    switch: { color },
    topicText: {
      color,
      shadow: pickColor({ gold: 'darkBrownOrange' }, '')
    },
    tableHeader: { color },
    userLink: {
      color: pickColor(
        {
          green: 'blueGreen',
          orange: 'darkBrownOrange',
          rose: 'passionFruit',
          pink: 'strongPink',
          gold: 'darkGold',
          platinum: 'darkPlatinum'
        },
        color
      )
    },
    verifyEmail: {
      color: pickColor({ green: 'green' }, color)
    },
    victory: { color: 'brownOrange' },
    warning: { color: 'redOrange' },
    xpNumber: { color: 'logoGreen' }
  };
}

const roleCache: Partial<Record<ThemeName, RoleTokens>> = {};

export function getThemeRoles(color: ThemeName): RoleTokens {
  if (!roleCache[color]) {
    roleCache[color] = buildThemeRoles(color);
  }
  return roleCache[color] as RoleTokens;
}

export function applyThemeVars(theme: ThemeName) {
  const tokens = themeRegistry[theme] || themeRegistry.logoBlue;
  const root = document.documentElement;
  root.style.setProperty('--theme-bg', tokens.general.bg);
  root.style.setProperty('--theme-hover-bg', tokens.general.hoverBg);
  root.style.setProperty('--theme-text', tokens.general.text);
  root.style.setProperty('--theme-border', tokens.general.border);
  root.style.setProperty('--ui-border', 'rgba(203, 213, 225, 0.78)');
  root.style.setProperty('--ui-border-strong', 'rgba(148, 163, 184, 0.65)');
  root.style.setProperty('--theme-disabled-bg', tokens.general.disabledBg);
  root.style.setProperty(
    '--theme-disabled-border',
    tokens.general.disabledBorder
  );
  root.style.setProperty('--reward-status-bg', tokens.general.rewardStatusBg);
  root.style.setProperty(
    '--reward-status-gradient',
    tokens.general.rewardStatusGradient
  );
  root.style.setProperty(
    '--perfect-star-color',
    tokens.general.perfectStarColor
  );

  root.style.setProperty('--chat-bg', tokens.chat.bg);
  root.style.setProperty('--chat-title-bg', tokens.chat.titleBg);
  root.style.setProperty('--chat-hover-bg', tokens.chat.hoverBg);
  root.style.setProperty('--chat-hover-title-bg', tokens.chat.hoverTitleBg);
  root.style.setProperty('--chat-text', tokens.chat.text);
  root.style.setProperty('--chat-border', tokens.chat.border);

  const accentVars = getThemeAccentVars(theme);
  for (const [key, value] of Object.entries(accentVars)) {
    root.style.setProperty(key, value);
  }

  const basePageBg = tokens.page.bg;
  const mobilePageBg =
    theme === 'gold'
      ? GOLD_MOBILE_PAGE_BG
      : amplifyBackground(tokens.page.bg, MOBILE_BG_AMPLIFY);
  const mediaQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOBILE_MEDIA_QUERY)
      : null;

  const setPageBackground = () => {
    const useMobile = mediaQuery ? mediaQuery.matches : false;
    const appliedBg = useMobile ? mobilePageBg : basePageBg;
    root.style.setProperty('--page-bg', appliedBg);
    root.style.setProperty('--app-bg', appliedBg);
  };

  root.style.setProperty('--page-bg-desktop', basePageBg);
  root.style.setProperty('--page-bg-mobile', mobilePageBg);
  setPageBackground();

  if (pageBgMediaCleanup) {
    pageBgMediaCleanup();
    pageBgMediaCleanup = null;
  }

  if (mediaQuery) {
    const listener = () => setPageBackground();
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', listener);
      pageBgMediaCleanup = () =>
        mediaQuery.removeEventListener('change', listener);
    } else {
      mediaQuery.onchange = listener;
      pageBgMediaCleanup = () => {
        mediaQuery.onchange = null;
      };
    }
  }
}

export function getScopedThemeVars(theme: ThemeName): Record<string, string> {
  const t = themeRegistry[theme] || themeRegistry.logoBlue;
  const setAlpha = (rgba: string, a: number) => {
    const m = rgba.match(
      /rgba\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/i
    );
    if (!m) return rgba;
    const [_, r, g, b] = m;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a))})`;
  };
  return {
    ...getThemeAccentVars(theme),
    ['--theme-bg']: t.general.bg,
    ['--theme-hover-bg']: t.general.hoverBg,
    ['--theme-text']: t.general.text,
    ['--theme-border']: t.general.border,
    ['--ui-border']: setAlpha(t.general.border, 0.35),
    ['--ui-border-strong']: setAlpha(t.general.border, 0.8),
    ['--theme-disabled-bg']: t.general.disabledBg,
    ['--theme-disabled-border']: t.general.disabledBorder,
    ['--reward-status-bg']: t.general.rewardStatusBg,
    ['--reward-status-gradient']: t.general.rewardStatusGradient,
    ['--perfect-star-color']: t.general.perfectStarColor,
    ['--chat-bg']: t.chat.bg,
    ['--chat-title-bg']: t.chat.titleBg,
    ['--chat-hover-bg']: t.chat.hoverBg,
    ['--chat-hover-title-bg']: t.chat.hoverTitleBg,
    ['--chat-text']: t.chat.text,
    ['--chat-border']: t.chat.border,
    ['--page-bg-desktop']: t.page.bg,
    ['--page-bg-mobile']:
      theme === 'gold'
        ? GOLD_MOBILE_PAGE_BG
        : amplifyBackground(t.page.bg, MOBILE_BG_AMPLIFY),
    ['--page-bg']: t.page.bg,
    ['--app-bg']: t.page.bg
  };
}
