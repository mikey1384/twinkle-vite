import {
  themeAccentRegistry,
  type ThemeName
} from '~/theme';

export function getVideoFrameColors(themeName: string) {
  const pack =
    themeAccentRegistry[themeName as ThemeName] || themeAccentRegistry.logoBlue;
  return {
    tint: pack.tint,
    ink: pack.ink,
    // The control bar is dark, so a dark theme colour (platinum, black, dark
    // blue) uses its light partner there.
    bar: luminance(pack.accent) > 0.2 ? pack.accent : pack.border
  };
}

export function luminance(hex: string) {
  const channels = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!channels) return 0;
  const [red, green, blue] = channels.slice(1).map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

// The shape a frame takes before anything about the video is known, and the
// limits for a broken or extreme one.
export const DEFAULT_RATIO = 16 / 9;

export function toFrameRatio(width: number, height: number) {
  if (!(width > 0) || !(height > 0)) return 0;
  return Math.min(4, Math.max(0.3, width / height));
}
