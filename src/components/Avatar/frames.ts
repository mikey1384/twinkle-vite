import { PROFILE_THEME_LADDER } from '~/constants/profileThemes';

// XP frames work like martial arts belts (Mikey 2026-12-26): one for each
// profile theme that XP unlocks, always the highest one earned. Names and XP
// are the theme ladder's own.
export type FrameKey =
  | 'black'
  | 'rose'
  | 'purple'
  | 'darkBlue'
  | 'vantaBlack'
  | 'red'
  | 'gold'
  | 'platinum';

// Zero, Ciel and Lumine wear a frame of their own, for who they are. It isn't
// a rung of the ladder: XP never gives it, and no member can have or choose it
// (Mikey 2026-12-26). readFrame below refuses these names, so none can arrive
// from the API or another tab either.
export type AiFrameKey = 'zero' | 'ciel' | 'lumine';

// Highest last
export const XP_FRAMES = PROFILE_THEME_LADDER.filter(({ xp }) => xp > 0).map(
  ({ theme, label, xp }) => ({ key: theme as FrameKey, label, xp })
);

// The names an older API, or another tab opened before the belts, still sends
const OLD_NAMES: Record<string, FrameKey> = {
  iron: 'black',
  bronze: 'purple',
  silver: 'darkBlue',
  sapphire: 'vantaBlack'
};

// A frame this page doesn't know is no frame, until a reload.
export function readFrame(name: unknown): FrameKey | null {
  const key = OLD_NAMES[String(name)] || name;
  return XP_FRAMES.find((frame) => frame.key === key)?.key ?? null;
}
