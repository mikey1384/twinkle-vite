import { Color } from '~/constants/css';
import {
  getAICardDisplayEngine,
  getAICardDisplayPrompt,
  getAICardDisplayWord,
  isUnrevealedTotalMystery
} from '~/helpers/aiCardDisplay';
import {
  getAICardDistillationYield,
  type AICardDistillationYield,
  type DistillableEssenceSlug
} from '~/helpers/aiCardDistillation';
import { isTotalMysteryQuality } from './totalMysteryGlow';

export type AICardRitualKind = 'burn' | 'distill';

export interface AICardBurnRitualPayload {
  kind: 'burn';
  xpAwarded: number | string;
}

export interface AICardDistillRitualPayload {
  kind: 'distill';
  essenceSlug: DistillableEssenceSlug;
  essenceName: string;
  quantity: number;
  iconKey: DistillableEssenceSlug;
}

export type AICardRitualPayload =
  | AICardBurnRitualPayload
  | AICardDistillRitualPayload;

export interface AICardTierTheme {
  level: number;
  tierKey: 'blue' | 'pink' | 'orange' | 'magenta' | 'gold' | 'black' | 'burned';
  tierLabel: string;
  baseColor: string;
  stockGradient: string;
  stockPatternTint: string;
  outerRim: string;
  foilPrimary: string;
  foilSecondary: string;
  foilGlow: string;
  innerBevelTop: string;
  innerBevelBottom: string;
  windowBorder: string;
  windowShadow: string;
  headerText: string;
  headerPillBg: string;
  headerPillBorder: string;
  nameplateBg: string;
  nameplateBorder: string;
  nameplateText: string;
  nameplateSubtext: string;
  backSurface: string;
  backPatternColor: string;
  backCrestPrimary: string;
  backCrestSecondary: string;
  backPlaqueBg: string;
  backPlaqueBorder: string;
  backTextPrimary: string;
  backTextSecondary: string;
  isObsidianGold: boolean;
  isBurned: boolean;
}

export interface AICardQualityMeta {
  quality: string;
  label: string;
  pipCount: number;
  accentColor: string;
  pipGlow: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  isTotalMystery: boolean;
  hasFoilSheen: boolean;
  hasPrismSheen: boolean;
}

export interface AICardBackProvenance {
  serialText: string;
  isSealedMystery: boolean;
  isTotalMystery: boolean;
  isBurned: boolean;
  isDistilled: boolean;
  word: string;
  tierLabel: string;
  qualityLabel: string;
  quote: string;
  style: string;
  engine: string;
  summonedDate: string;
  ownerName: string;
  summonerName: string;
  distillYield: AICardDistillationYield | null;
  burnXP: number | string;
}

export interface AICardRitualTheme {
  kind: AICardRitualKind;
  motionStyle: 'upward_flame' | 'inward_crystallize';
  durationMs: number;
  primaryColor: string;
  secondaryColor: string;
  highlightColor: string;
  coreDarkColor: string;
  glowShadow: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  badgeLabel: string;
  subLabel: string;
  essenceSlug?: DistillableEssenceSlug;
  iconKey?: DistillableEssenceSlug;
}

export const AI_CARD_BURN_RITUAL_MS = 2000;
export const AI_CARD_DISTILL_RITUAL_MS = 2400;

const TIER_THEMES: Record<number, AICardTierTheme> = {
  1: {
    level: 1,
    tierKey: 'blue',
    tierLabel: 'BLUE',
    baseColor: Color.logoBlue(),
    stockGradient:
      'linear-gradient(155deg, #6bb2ff 0%, #418ceb 38%, #2a72d6 74%, #1e57b5 100%)',
    stockPatternTint: 'rgba(225, 243, 255, 0.14)',
    outerRim: 'rgba(214, 238, 255, 0.65)',
    foilPrimary: '#e3f3ff',
    foilSecondary: '#9cd0ff',
    foilGlow: 'rgba(130, 200, 255, 0.5)',
    innerBevelTop: 'rgba(255, 255, 255, 0.42)',
    innerBevelBottom: 'rgba(12, 42, 99, 0.5)',
    windowBorder: 'rgba(224, 242, 255, 0.78)',
    windowShadow:
      'inset 0 2px 6px rgba(8, 26, 68, 0.5), 0 1px 0 rgba(255, 255, 255, 0.35)',
    headerText: '#f4faff',
    headerPillBg: 'rgba(12, 41, 98, 0.42)',
    headerPillBorder: 'rgba(205, 234, 255, 0.45)',
    nameplateBg:
      'linear-gradient(180deg, rgba(16, 46, 108, 0.56) 0%, rgba(11, 32, 78, 0.74) 100%)',
    nameplateBorder: 'rgba(209, 236, 255, 0.52)',
    nameplateText: '#ffffff',
    nameplateSubtext: '#cce7ff',
    backSurface:
      'radial-gradient(circle at 50% 24%, #4f9cf7 0%, #2768c7 52%, #133575 100%)',
    backPatternColor: 'rgba(219, 240, 255, 0.16)',
    backCrestPrimary: '#e8f5ff',
    backCrestSecondary: '#8ec9ff',
    backPlaqueBg: 'rgba(9, 24, 60, 0.78)',
    backPlaqueBorder: 'rgba(191, 228, 255, 0.48)',
    backTextPrimary: '#f6fbff',
    backTextSecondary: '#bfdfff',
    isObsidianGold: false,
    isBurned: false
  },
  2: {
    level: 2,
    tierKey: 'pink',
    tierLabel: 'PINK',
    baseColor: Color.pink(),
    stockGradient:
      'linear-gradient(155deg, #ff96cc 0%, #ff69b4 40%, #e04696 76%, #b52c75 100%)',
    stockPatternTint: 'rgba(255, 235, 246, 0.16)',
    outerRim: 'rgba(255, 228, 242, 0.7)',
    foilPrimary: '#fff0f8',
    foilSecondary: '#ffc2e2',
    foilGlow: 'rgba(255, 165, 214, 0.55)',
    innerBevelTop: 'rgba(255, 255, 255, 0.45)',
    innerBevelBottom: 'rgba(110, 16, 66, 0.48)',
    windowBorder: 'rgba(255, 234, 245, 0.8)',
    windowShadow:
      'inset 0 2px 6px rgba(92, 12, 54, 0.46), 0 1px 0 rgba(255, 255, 255, 0.35)',
    headerText: '#fff7fb',
    headerPillBg: 'rgba(114, 18, 69, 0.42)',
    headerPillBorder: 'rgba(255, 221, 239, 0.5)',
    nameplateBg:
      'linear-gradient(180deg, rgba(114, 19, 70, 0.56) 0%, rgba(80, 11, 49, 0.76) 100%)',
    nameplateBorder: 'rgba(255, 220, 239, 0.56)',
    nameplateText: '#ffffff',
    nameplateSubtext: '#ffd6ec',
    backSurface:
      'radial-gradient(circle at 50% 24%, #ff82c1 0%, #cf3b89 52%, #6d1445 100%)',
    backPatternColor: 'rgba(255, 228, 244, 0.17)',
    backCrestPrimary: '#fff2f9',
    backCrestSecondary: '#ffb5dc',
    backPlaqueBg: 'rgba(66, 10, 42, 0.78)',
    backPlaqueBorder: 'rgba(255, 206, 233, 0.5)',
    backTextPrimary: '#fff7fb',
    backTextSecondary: '#ffcce8',
    isObsidianGold: false,
    isBurned: false
  },
  3: {
    level: 3,
    tierKey: 'orange',
    tierLabel: 'ORANGE',
    baseColor: Color.orange(),
    stockGradient:
      'linear-gradient(155deg, #ffb84d 0%, #ff8c00 40%, #df6b00 76%, #b34d00 100%)',
    stockPatternTint: 'rgba(255, 244, 214, 0.16)',
    outerRim: 'rgba(255, 236, 194, 0.72)',
    foilPrimary: '#fff5dc',
    foilSecondary: '#ffd082',
    foilGlow: 'rgba(255, 190, 82, 0.55)',
    innerBevelTop: 'rgba(255, 250, 232, 0.48)',
    innerBevelBottom: 'rgba(112, 43, 0, 0.5)',
    windowBorder: 'rgba(255, 238, 200, 0.82)',
    windowShadow:
      'inset 0 2px 6px rgba(96, 36, 0, 0.48), 0 1px 0 rgba(255, 244, 215, 0.36)',
    headerText: '#fffaf0',
    headerPillBg: 'rgba(112, 44, 0, 0.46)',
    headerPillBorder: 'rgba(255, 229, 179, 0.52)',
    nameplateBg:
      'linear-gradient(180deg, rgba(108, 43, 0, 0.6) 0%, rgba(76, 28, 0, 0.78) 100%)',
    nameplateBorder: 'rgba(255, 226, 170, 0.58)',
    nameplateText: '#fffdf7',
    nameplateSubtext: '#ffe0a8',
    backSurface:
      'radial-gradient(circle at 50% 24%, #ffa638 0%, #d46300 52%, #6e2b00 100%)',
    backPatternColor: 'rgba(255, 236, 195, 0.17)',
    backCrestPrimary: '#fff6de',
    backCrestSecondary: '#ffc970',
    backPlaqueBg: 'rgba(62, 24, 0, 0.8)',
    backPlaqueBorder: 'rgba(255, 214, 145, 0.5)',
    backTextPrimary: '#fffaf0',
    backTextSecondary: '#ffdda3',
    isObsidianGold: false,
    isBurned: false
  },
  4: {
    level: 4,
    tierKey: 'magenta',
    tierLabel: 'MAGENTA',
    baseColor: Color.magenta(),
    stockGradient:
      'linear-gradient(155deg, #f562b8 0%, #df3296 38%, #b31975 74%, #820c54 100%)',
    stockPatternTint: 'rgba(255, 224, 244, 0.15)',
    outerRim: 'rgba(255, 217, 243, 0.72)',
    foilPrimary: '#ffe8f8',
    foilSecondary: '#f7a1dd',
    foilGlow: 'rgba(244, 128, 206, 0.55)',
    innerBevelTop: 'rgba(255, 236, 249, 0.44)',
    innerBevelBottom: 'rgba(84, 5, 53, 0.55)',
    windowBorder: 'rgba(255, 222, 245, 0.82)',
    windowShadow:
      'inset 0 2px 7px rgba(72, 4, 46, 0.54), 0 1px 0 rgba(255, 228, 247, 0.34)',
    headerText: '#fff5fc',
    headerPillBg: 'rgba(78, 8, 52, 0.48)',
    headerPillBorder: 'rgba(255, 210, 241, 0.52)',
    nameplateBg:
      'linear-gradient(180deg, rgba(78, 8, 52, 0.62) 0%, rgba(52, 4, 36, 0.8) 100%)',
    nameplateBorder: 'rgba(255, 206, 240, 0.58)',
    nameplateText: '#ffffff',
    nameplateSubtext: '#ffc9ee',
    backSurface:
      'radial-gradient(circle at 50% 24%, #ec4aa8 0%, #a8176d 52%, #4c0732 100%)',
    backPatternColor: 'rgba(255, 218, 243, 0.16)',
    backCrestPrimary: '#ffedf9',
    backCrestSecondary: '#f79cd8',
    backPlaqueBg: 'rgba(46, 5, 31, 0.8)',
    backPlaqueBorder: 'rgba(250, 186, 230, 0.52)',
    backTextPrimary: '#fff5fc',
    backTextSecondary: '#f9c2e8',
    isObsidianGold: false,
    isBurned: false
  },
  5: {
    level: 5,
    tierKey: 'gold',
    tierLabel: 'GOLD',
    baseColor: Color.gold(),
    stockGradient:
      'linear-gradient(155deg, #fff099 0%, #ffcb32 36%, #e6a30b 72%, #b87600 100%)',
    stockPatternTint: 'rgba(255, 252, 224, 0.24)',
    outerRim: 'rgba(255, 248, 202, 0.88)',
    foilPrimary: '#fffbe0',
    foilSecondary: '#ffe169',
    foilGlow: 'rgba(255, 218, 92, 0.65)',
    innerBevelTop: 'rgba(255, 255, 238, 0.65)',
    innerBevelBottom: 'rgba(112, 66, 0, 0.5)',
    windowBorder: 'rgba(255, 248, 204, 0.9)',
    windowShadow:
      'inset 0 2px 7px rgba(92, 52, 0, 0.45), 0 1px 0 rgba(255, 253, 230, 0.55)',
    headerText: '#fffdf2',
    headerPillBg: 'rgba(92, 54, 0, 0.64)',
    headerPillBorder: 'rgba(255, 242, 179, 0.72)',
    nameplateBg:
      'linear-gradient(180deg, rgba(84, 49, 0, 0.76) 0%, rgba(56, 31, 0, 0.88) 100%)',
    nameplateBorder: 'rgba(255, 236, 153, 0.78)',
    nameplateText: '#fff9df',
    nameplateSubtext: '#ffe27a',
    backSurface:
      'radial-gradient(circle at 50% 24%, #ffe066 0%, #c98608 50%, #593300 100%)',
    backPatternColor: 'rgba(255, 247, 204, 0.2)',
    backCrestPrimary: '#fffbe0',
    backCrestSecondary: '#ffd966',
    backPlaqueBg: 'rgba(48, 27, 0, 0.84)',
    backPlaqueBorder: 'rgba(255, 228, 138, 0.66)',
    backTextPrimary: '#fffbeb',
    backTextSecondary: '#ffe38f',
    isObsidianGold: false,
    isBurned: false
  },
  6: {
    level: 6,
    tierKey: 'black',
    tierLabel: 'BLACK',
    baseColor: Color.midnightBlack(),
    stockGradient:
      'linear-gradient(155deg, #242e69 0%, #101742 36%, #090d29 72%, #040614 100%)',
    stockPatternTint: 'rgba(255, 224, 130, 0.14)',
    outerRim: 'rgba(255, 224, 135, 0.78)',
    foilPrimary: '#ffe9a3',
    foilSecondary: '#d4a238',
    foilGlow: 'rgba(255, 212, 102, 0.58)',
    innerBevelTop: 'rgba(255, 230, 148, 0.42)',
    innerBevelBottom: 'rgba(0, 0, 0, 0.82)',
    windowBorder: 'rgba(245, 208, 109, 0.82)',
    windowShadow:
      'inset 0 2px 10px rgba(0, 0, 0, 0.78), 0 0 12px rgba(255, 212, 102, 0.22)',
    headerText: '#ffecb3',
    headerPillBg: 'rgba(4, 7, 22, 0.76)',
    headerPillBorder: 'rgba(245, 205, 104, 0.62)',
    nameplateBg:
      'linear-gradient(180deg, rgba(10, 15, 44, 0.86) 0%, rgba(4, 6, 20, 0.95) 100%)',
    nameplateBorder: 'rgba(245, 205, 104, 0.68)',
    nameplateText: '#fff3c4',
    nameplateSubtext: '#e6be67',
    backSurface:
      'radial-gradient(circle at 50% 22%, #232d6b 0%, #0d1338 48%, #040614 100%)',
    backPatternColor: 'rgba(255, 220, 125, 0.18)',
    backCrestPrimary: '#ffebb0',
    backCrestSecondary: '#d49d35',
    backPlaqueBg: 'rgba(6, 9, 26, 0.88)',
    backPlaqueBorder: 'rgba(245, 205, 104, 0.64)',
    backTextPrimary: '#fff6d6',
    backTextSecondary: '#e4c377',
    isObsidianGold: true,
    isBurned: false
  }
};

const BURNED_THEME: AICardTierTheme = {
  level: 0,
  tierKey: 'burned',
  tierLabel: 'BURNED',
  baseColor: '#262122',
  stockGradient:
    'linear-gradient(155deg, #3a3334 0%, #241f20 45%, #161213 100%)',
  stockPatternTint: 'rgba(255, 255, 255, 0.05)',
  outerRim: 'rgba(186, 178, 178, 0.35)',
  foilPrimary: '#cfc7c4',
  foilSecondary: '#7e7473',
  foilGlow: 'rgba(160, 150, 148, 0.25)',
  innerBevelTop: 'rgba(255, 255, 255, 0.14)',
  innerBevelBottom: 'rgba(0, 0, 0, 0.72)',
  windowBorder: 'rgba(176, 166, 164, 0.4)',
  windowShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.65)',
  headerText: '#e5dedc',
  headerPillBg: 'rgba(14, 11, 12, 0.65)',
  headerPillBorder: 'rgba(176, 166, 164, 0.35)',
  nameplateBg: 'rgba(15, 12, 13, 0.78)',
  nameplateBorder: 'rgba(176, 166, 164, 0.35)',
  nameplateText: '#e8e2e0',
  nameplateSubtext: '#aca2a0',
  backSurface:
    'radial-gradient(circle at 50% 24%, #383032 0%, #1e191b 56%, #110e0f 100%)',
  backPatternColor: 'rgba(214, 204, 200, 0.08)',
  backCrestPrimary: '#cfc7c4',
  backCrestSecondary: '#7c7270',
  backPlaqueBg: 'rgba(14, 11, 12, 0.84)',
  backPlaqueBorder: 'rgba(176, 166, 164, 0.38)',
  backTextPrimary: '#ebe5e3',
  backTextSecondary: '#b5aaa7',
  isObsidianGold: false,
  isBurned: true
};

export function getAICardTierTheme(
  level?: number | string | null,
  isBurned?: boolean | number | null
): AICardTierTheme {
  if (isBurned) return BURNED_THEME;
  const normalizedLevel = Math.floor(Number(level));
  return TIER_THEMES[normalizedLevel] || TIER_THEMES[1];
}

export function getAICardQualityMeta(
  quality?: string | null,
  isBurned?: boolean | number | null,
  forceTotalMystery = false
): AICardQualityMeta {
  const normalized = String(quality || '').trim().toLowerCase();
  if (forceTotalMystery || isTotalMysteryQuality(quality)) {
    return {
      quality: '???',
      label: 'MYSTERY',
      pipCount: 3,
      accentColor: '#ffd452',
      pipGlow: 'rgba(255, 212, 82, 0.75)',
      badgeBg: 'rgba(14, 18, 42, 0.78)',
      badgeText: '#ffe999',
      badgeBorder: 'rgba(255, 219, 107, 0.75)',
      isTotalMystery: !isBurned,
      hasFoilSheen: !isBurned,
      hasPrismSheen: false
    };
  }

  const hasFoilSheen =
    !isBurned &&
    (normalized === 'rare' ||
      normalized === 'elite' ||
      normalized === 'legendary');
  const hasPrismSheen = !isBurned && normalized === 'legendary';

  switch (normalized) {
    case 'superior':
      return {
        quality: 'superior',
        label: 'SUPERIOR',
        pipCount: 2,
        accentColor: '#4ade80',
        pipGlow: 'rgba(74, 222, 128, 0.72)',
        badgeBg: 'rgba(12, 48, 28, 0.78)',
        badgeText: '#86efac',
        badgeBorder: 'rgba(74, 222, 128, 0.65)',
        isTotalMystery: false,
        hasFoilSheen,
        hasPrismSheen
      };
    case 'rare':
      return {
        quality: 'rare',
        label: 'RARE',
        pipCount: 3,
        accentColor: '#c084fc',
        pipGlow: 'rgba(192, 132, 252, 0.8)',
        badgeBg: 'rgba(42, 14, 74, 0.8)',
        badgeText: '#e9d5ff',
        badgeBorder: 'rgba(192, 132, 252, 0.72)',
        isTotalMystery: false,
        hasFoilSheen,
        hasPrismSheen
      };
    case 'elite':
      return {
        quality: 'elite',
        label: 'ELITE',
        pipCount: 4,
        accentColor: '#ff7854',
        pipGlow: 'rgba(255, 120, 84, 0.85)',
        badgeBg: 'rgba(72, 18, 10, 0.82)',
        badgeText: '#ffd2c2',
        badgeBorder: 'rgba(255, 132, 92, 0.78)',
        isTotalMystery: false,
        hasFoilSheen,
        hasPrismSheen
      };
    case 'legendary':
      return {
        quality: 'legendary',
        label: 'LEGENDARY',
        pipCount: 5,
        accentColor: '#ffd447',
        pipGlow: 'rgba(255, 212, 71, 0.92)',
        badgeBg: 'rgba(58, 36, 4, 0.86)',
        badgeText: '#fff2b2',
        badgeBorder: 'rgba(255, 219, 92, 0.88)',
        isTotalMystery: false,
        hasFoilSheen,
        hasPrismSheen
      };
    default:
      return {
        quality: 'common',
        label: 'COMMON',
        pipCount: 1,
        accentColor: '#e2e8f0',
        pipGlow: 'rgba(226, 232, 240, 0.45)',
        badgeBg: 'rgba(15, 23, 42, 0.56)',
        badgeText: '#f1f5f9',
        badgeBorder: 'rgba(226, 232, 240, 0.42)',
        isTotalMystery: false,
        hasFoilSheen: false,
        hasPrismSheen: false
      };
  }
}

export function hasRevealedAICardImage(card: any): boolean {
  if (!card) return false;
  const imagePath =
    typeof card.imagePath === 'string' ? card.imagePath.trim() : '';
  return !!imagePath && !/^generating\.{0,3}$/i.test(imagePath);
}

export function isSealedMysteryAICard(card: any): boolean {
  if (!card || Number(card.isBurned) === 1) return false;
  // Partial unhydrated card stubs in cardObj (e.g. { id } before loadAICard
  // resolves) must not mount flipped as Sealed Mystery cards.
  const isHydrated = Boolean(
    card.isMysteryCard ||
      Number(card.isTotalMystery) === 1 ||
      card.word ||
      card.quality ||
      card.level
  );
  if (!isHydrated) return false;
  return !hasRevealedAICardImage(card);
}

export function getAICardBackProvenance(
  card: any,
  burnXPInput?: number | string
): AICardBackProvenance {
  const isBurned = Number(card?.isBurned) === 1;
  const isDistilled =
    isBurned &&
    (Boolean(Number(card?.isDistilled)) ||
      card?.lastRitualResult?.kind === 'distill');
  const isTotalMystery = isUnrevealedTotalMystery(card);
  const isSealedMystery = isSealedMysteryAICard(card);
  const levelNum = Math.floor(Number(card?.level || 1));
  const tierLabel = (TIER_THEMES[levelNum] || TIER_THEMES[1]).tierLabel;
  const rawQuality = String(card?.quality || '').trim();
  const qualityLabel = isTotalMystery
    ? '???'
    : (rawQuality || 'common').toUpperCase();

  const word = getAICardDisplayWord(card);
  // Zero-spoiler guarantee: never reveal prompt/exampleText, style, engine,
  // or distillation eligibility while a Mystery Card is still unrevealed.
  const revealedQuoteRaw =
    !isSealedMystery && !isTotalMystery
      ? String(
          getAICardDisplayPrompt(card) || card?.exampleText || ''
        ).trim()
      : '';
  const quote =
    revealedQuoteRaw && revealedQuoteRaw !== '???' ? revealedQuoteRaw : '';
  const style =
    !isSealedMystery && !isTotalMystery && typeof card?.style === 'string'
      ? card.style.trim()
      : '';
  const engine = !isSealedMystery ? getAICardDisplayEngine(card) : '';

  const formattedDate =
    card?.timeStamp && Number.isFinite(Number(card.timeStamp))
      ? new Date(Number(card.timeStamp) * 1000).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        })
      : '';

  const ownerName =
    typeof card?.owner?.username === 'string' ? card.owner.username : '';
  const summonerName =
    typeof card?.creator?.username === 'string' ? card.creator.username : '';

  const distillYield =
    !isBurned && !isSealedMystery && !isTotalMystery
      ? getAICardDistillationYield({
          level: levelNum,
          quality: rawQuality
        })
      : null;

  const burnXP: number | string = isTotalMystery
    ? '???'
    : burnXPInput ?? '';

  return {
    serialText: card?.id ? `#${card.id}` : '#---',
    isSealedMystery,
    isTotalMystery,
    isBurned,
    isDistilled,
    word,
    tierLabel,
    qualityLabel,
    quote,
    style,
    engine: engine === 'DALL-E 3' ? 'DALL·E 3' : engine,
    summonedDate: formattedDate,
    ownerName,
    summonerName:
      summonerName && summonerName !== ownerName ? summonerName : '',
    distillYield,
    burnXP
  };
}

export function getAICardRitualConfig(
  ritual: AICardRitualPayload
): AICardRitualTheme {
  if (ritual.kind === 'burn') {
    const hasFiniteNumber =
      typeof ritual.xpAwarded === 'number' && Number.isFinite(ritual.xpAwarded);
    const trimmedString =
      typeof ritual.xpAwarded === 'string' ? ritual.xpAwarded.trim() : '';
    const hasValidString =
      !!trimmedString &&
      trimmedString !== '???' &&
      trimmedString.toLowerCase() !== 'nan';
    const badgeLabel = hasFiniteNumber
      ? `+${(ritual.xpAwarded as number).toLocaleString('en-US')} XP`
      : hasValidString
        ? `+${trimmedString} XP`
        : 'XP EARNED';
    return {
      kind: 'burn',
      motionStyle: 'upward_flame',
      durationMs: AI_CARD_BURN_RITUAL_MS,
      primaryColor: '#ff5a1f',
      secondaryColor: '#ff9900',
      highlightColor: '#dc2626',
      coreDarkColor: '#291612',
      glowShadow:
        '0 0 28px rgba(255, 90, 31, 0.85), 0 0 56px rgba(220, 38, 38, 0.65)',
      badgeBg: 'linear-gradient(135deg, #3b130a 0%, #6b1d0d 100%)',
      badgeBorder: '#ff9900',
      badgeText: '#fff4d6',
      badgeLabel,
      subLabel: 'CARD BURNED'
    };
  }

  const quantity = Math.max(1, Math.floor(Number(ritual.quantity || 1)));
  const essenceName = ritual.essenceName || 'Satchel Essence';
  const badgeLabel = `+${quantity} ${essenceName}`;

  if (ritual.essenceSlug === 'rare_spark') {
    return {
      kind: 'distill',
      motionStyle: 'inward_crystallize',
      durationMs: AI_CARD_DISTILL_RITUAL_MS,
      primaryColor: '#2d8cff',
      secondaryColor: '#7cc4ff',
      highlightColor: '#dbeafe',
      coreDarkColor: '#0b2254',
      glowShadow:
        '0 0 28px rgba(45, 140, 255, 0.88), 0 0 56px rgba(124, 196, 255, 0.62)',
      badgeBg: 'linear-gradient(135deg, #0b2254 0%, #17469e 100%)',
      badgeBorder: '#7cc4ff',
      badgeText: '#eff6ff',
      badgeLabel,
      subLabel: 'SATCHEL ESSENCE',
      essenceSlug: 'rare_spark',
      iconKey: ritual.iconKey || 'rare_spark'
    };
  }

  if (ritual.essenceSlug === 'solar_relic') {
    return {
      kind: 'distill',
      motionStyle: 'inward_crystallize',
      durationMs: AI_CARD_DISTILL_RITUAL_MS,
      primaryColor: '#f5b700',
      secondaryColor: '#ffe680',
      highlightColor: '#fef9c3',
      coreDarkColor: '#2e1f05',
      glowShadow:
        '0 0 30px rgba(245, 183, 0, 0.9), 0 0 60px rgba(255, 230, 128, 0.65)',
      badgeBg: 'linear-gradient(135deg, #2e1f05 0%, #6b4809 100%)',
      badgeBorder: '#ffe680',
      badgeText: '#fefce8',
      badgeLabel,
      subLabel: 'SATCHEL ESSENCE',
      essenceSlug: 'solar_relic',
      iconKey: ritual.iconKey || 'solar_relic'
    };
  }

  return {
    kind: 'distill',
    motionStyle: 'inward_crystallize',
    durationMs: AI_CARD_DISTILL_RITUAL_MS,
    primaryColor: '#9b4dff',
    secondaryColor: '#d4a6ff',
    highlightColor: '#f3e8ff',
    coreDarkColor: '#230b47',
    glowShadow:
      '0 0 28px rgba(155, 77, 255, 0.88), 0 0 58px rgba(212, 166, 255, 0.64)',
    badgeBg: 'linear-gradient(135deg, #230b47 0%, #4f1d96 100%)',
    badgeBorder: '#d4a6ff',
    badgeText: '#faf5ff',
    badgeLabel,
    subLabel: 'SATCHEL ESSENCE',
    essenceSlug: 'elite_prism',
    iconKey: ritual.iconKey || 'elite_prism'
  };
}

export function prefersReducedMotion(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
