// Crisp 16-bit retro pixel-art icons & WoW-inspired rarity palette shared across
// Word Battle Loot, Twinkle Satchel, Forge Bench, and Twinkle Trade Materials.
// Pure SVG pixel-grid builder (zero DOM/canvas dependency so Satchel/Trade stay
// lightweight and SSR/Node-safe).
function pixelSvg(rows: string[], palette: Record<string, string>) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  let body = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let run = 1;
      while (row[x + run] === ch) run++;
      const fill = palette[ch];
      if (ch !== '.' && fill) {
        body += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`;
      }
      x += run;
    }
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export type SatchelRarity =
  | 'poor'
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary';

export const SATCHEL_RARITY_META: Record<
  SatchelRarity,
  {
    label: string;
    color: string;
    border: string;
    bg: string;
    glow: string;
    badgeBg: string;
  }
> = {
  poor: {
    label: 'Curio',
    color: '#9d9d9d',
    border: '#6f6f78',
    bg: 'rgba(157, 157, 157, 0.10)',
    glow: 'rgba(157, 157, 157, 0.25)',
    badgeBg: 'rgba(157, 157, 157, 0.18)'
  },
  common: {
    label: 'Common',
    color: '#f4f5fa',
    border: '#b7b9cc',
    bg: 'rgba(244, 245, 250, 0.08)',
    glow: 'rgba(244, 245, 250, 0.24)',
    badgeBg: 'rgba(244, 245, 250, 0.14)'
  },
  uncommon: {
    label: 'Uncommon',
    color: '#4be36d',
    border: '#3ec75d',
    bg: 'rgba(75, 227, 109, 0.12)',
    glow: 'rgba(75, 227, 109, 0.34)',
    badgeBg: 'rgba(75, 227, 109, 0.18)'
  },
  rare: {
    label: 'Rare',
    color: '#4da6ff',
    border: '#3e92eb',
    bg: 'rgba(77, 166, 255, 0.13)',
    glow: 'rgba(77, 166, 255, 0.38)',
    badgeBg: 'rgba(77, 166, 255, 0.2)'
  },
  epic: {
    label: 'Epic',
    color: '#c27bff',
    border: '#b262f5',
    bg: 'rgba(194, 123, 255, 0.15)',
    glow: 'rgba(194, 123, 255, 0.44)',
    badgeBg: 'rgba(194, 123, 255, 0.22)'
  },
  legendary: {
    label: 'Legendary',
    color: '#ffd34d',
    border: '#f5b82e',
    bg: 'rgba(255, 211, 77, 0.17)',
    glow: 'rgba(255, 211, 77, 0.55)',
    badgeBg: 'rgba(255, 211, 77, 0.24)'
  }
};

export function getSatchelRarityMeta(rarity: string | undefined) {
  const key = (rarity || 'common').toLowerCase() as SatchelRarity;
  return SATCHEL_RARITY_META[key] || SATCHEL_RARITY_META.common;
}

// High-contrast light-surface rarity palette for V6 Trade / Auction House / Satchel UI
// (#ffffff cards on #f5f7fa canvas, WCAG AA text contrast, zero gradients).
export const SATCHEL_RARITY_LIGHT_META: Record<
  SatchelRarity,
  {
    label: string;
    color: string;
    border: string;
    bg: string;
    badgeBg: string;
  }
> = {
  poor: {
    label: 'Curio',
    color: '#475569',
    border: '#cbd5e1',
    bg: '#f1f5f9',
    badgeBg: '#e2e8f0'
  },
  common: {
    label: 'Common',
    color: '#334155',
    border: '#cbd5e1',
    bg: '#f8fafc',
    badgeBg: '#e2e8f0'
  },
  uncommon: {
    label: 'Uncommon',
    color: '#15803d',
    border: '#86efac',
    bg: '#f0fdf4',
    badgeBg: '#dcfce7'
  },
  rare: {
    label: 'Rare',
    color: '#1d4ed8',
    border: '#93c5fd',
    bg: '#eff6ff',
    badgeBg: '#dbeafe'
  },
  epic: {
    label: 'Epic',
    color: '#7e22ce',
    border: '#d8b4fe',
    bg: '#faf5ff',
    badgeBg: '#f3e8ff'
  },
  legendary: {
    label: 'Legendary',
    color: '#b45309',
    border: '#fcd34d',
    bg: '#fffbeb',
    badgeBg: '#fef3c7'
  }
};

export function getSatchelRarityLightMeta(rarity: string | undefined) {
  const key = (rarity || 'common').toLowerCase() as SatchelRarity;
  return SATCHEL_RARITY_LIGHT_META[key] || SATCHEL_RARITY_LIGHT_META.common;
}

const INK = '#120d1f';

export const SATCHEL_ICONS: Record<string, string> = {
  ink_dust: pixelSvg(
    [
      '....pp....',
      '...pbbp...',
      '..pbssbp..',
      '.pbssssbp.',
      'pbsswwssbp',
      '.pbssssbp.',
      '..pbbbbp..',
      '...pppp...'
    ],
    { p: INK, b: '#473d70', s: '#b7a9f5', w: '#ffffff' }
  ),
  parchment_essence: pixelSvg(
    [
      '..kkkkkk..',
      '.kppppppk.',
      '.kpbbbbpk.',
      '.kppggppk.',
      '.kpbbbbpk.',
      '.kppppppk.',
      '..kkkkkk..'
    ],
    { k: INK, p: '#f6e7c1', b: '#bfa065', g: '#ffd34d' }
  ),
  curio_lint: pixelSvg(
    [
      '...kkkk...',
      '..kggggk..',
      '.kgllllgk.',
      'kglgllglgk',
      '.kgllllgk.',
      '..kggggk..',
      '...kkkk...'
    ],
    { k: INK, g: '#7f808f', l: '#c4c5d4' }
  ),
  curio_quote: pixelSvg(
    [
      '.kkk..kkk.',
      'kllk..kllk',
      'kllk..kllk',
      '.kkl...kkl',
      '..k.....k.'
    ],
    { k: INK, l: '#c4c5d4' }
  ),
  curio_vowel: pixelSvg(
    [
      '.kkkkkkkk.',
      'kppppppppk',
      'kppkbbkppk',
      'kpkbppbpkp',
      'kpkbbbbpkp',
      'kpkbppbpkp',
      'kppppppppk',
      '.kkkkkkkk.'
    ],
    { k: INK, p: '#dad6c8', b: '#6b6478' }
  ),
  curio_comma: pixelSvg(
    [
      '...kkkk...',
      '..kddddk..',
      '..kdggdk..',
      '..kddddk..',
      '...kddk...',
      '..kddk....',
      '..kkk.....'
    ],
    { k: INK, d: '#9c8a62', g: '#e8d090' }
  ),
  curio_apostrophe: pixelSvg(
    [
      '...kkkk...',
      '..kaaaak..',
      '..kagkak..',
      '...kaak...',
      '..kaak....',
      '..kkk.....'
    ],
    { k: INK, a: '#b88c4a', g: '#ffe194' }
  ),
  silent_letter_fossil: pixelSvg(
    [
      '..kkkkkk..',
      '.kssssssk.',
      'ksggggggsk',
      'ksgllglgsk',
      'ksgglgggsk',
      'ksgllglgsk',
      '.kssssssk.',
      '..kkkkkk..'
    ],
    { k: INK, s: '#2f4538', g: '#4be36d', l: '#c2ffd0' }
  ),
  root_word_amber: pixelSvg(
    [
      '...kkkk...',
      '..kaaaak..',
      '.kaoyyoak.',
      'kaoywwyoak',
      'kaoyyyyoak',
      '.kaooooak.',
      '..kaaaak..',
      '...kkkk...'
    ],
    { k: INK, a: '#9e530e', o: '#f59c24', y: '#ffd859', w: '#fff8d1' }
  ),
  mythic_vowel_shard: pixelSvg(
    [
      '....kk....',
      '...kbbk...',
      '..kbllbk..',
      '.kblwwlbk.',
      'kbllwwllbk',
      '.kbllllbk.',
      '..kbbbbk..',
      '...kbbk...',
      '....kk....'
    ],
    { k: INK, b: '#1e66c7', l: '#67bdff', w: '#e8f6ff' }
  ),
  syntax_crystal: pixelSvg(
    [
      '...kkkk...',
      '..kcccck..',
      '.kcwbbwck.',
      'kcwbbbbwck',
      'kcbbbbbbck',
      '.kcbwwbck.',
      '..kcccck..',
      '...kkkk...'
    ],
    { k: INK, c: '#2c7ef2', b: '#87ceff', w: '#ffffff' }
  ),
  boss_lexicon_core: pixelSvg(
    [
      '..kkkkkk..',
      '.kppppppk.',
      'kpvvvvvvpk',
      'kpvwwwwvpk',
      'kpvwllwvpk',
      'kpvvvvvvpk',
      '.kppppppk.',
      '..kkkkkk..'
    ],
    { k: INK, p: '#5c219c', v: '#c27bff', l: '#f0d6ff', w: '#ffffff' }
  ),
  prismatic_lexicon_heart: pixelSvg(
    [
      '.kkk..kkk.',
      'kgggkgggk.',
      'kgwwggccgk',
      'kgwppccggk',
      '.kgppccgk.',
      '..kgpggk..',
      '...kggk...',
      '....kk....'
    ],
    {
      k: INK,
      g: '#ffd34d',
      w: '#ffffff',
      p: '#ff6ad5',
      c: '#63e2ff'
    }
  ),
  bound_ink_ingot: pixelSvg(
    [
      '..kkkkkk..',
      '.kggggggk.',
      'kgwwiiiiik',
      'kgiigggigk',
      'kgiigggigk',
      'kgiiiiiigk',
      '.kggggggk.',
      '..kkkkkk..'
    ],
    { k: INK, g: '#4be36d', i: '#352a5c', w: '#d6ffe0' }
  ),
  arcane_lexicon_seal: pixelSvg(
    [
      '..kkkkkk..',
      '.kggbbggk.',
      'kgbllllbgk',
      'kblwbbwlbk',
      'kblbwwblbk',
      'kgbllllbgk',
      '.kggbbggk.',
      '..kggggk..'
    ],
    { k: INK, g: '#ffd34d', b: '#2466cc', l: '#6bc4ff', w: '#ffffff' }
  ),
  rare_spark: pixelSvg(
    [
      '....kk....',
      '....kc....',
      '...kcwk...',
      '.k..cw..k.',
      'kccwyywcck',
      'kccwyywcck',
      '.k..cw..k.',
      '...kcwk...',
      '....kc....',
      '....kk....'
    ],
    { k: INK, c: '#38f2ff', w: '#ffffff', y: '#fff2a6' }
  ),
  elite_prism: pixelSvg(
    [
      '....kk....',
      '...kppk...',
      '...kvvk...',
      '..kpwwpk..',
      '..kvwwvk..',
      '.kpvwwvpk.',
      '.kvvvllvk.',
      'kpvvvvvvpk',
      'kkkkkkkkkk'
    ],
    { k: INK, p: '#6b22bf', v: '#c27bff', l: '#e7c7ff', w: '#ffffff' }
  ),
  solar_relic: pixelSvg(
    [
      '....gg....',
      '.g.kggk.g.',
      '..kgyygk..',
      '.kgywwygk.',
      'gkywwwwykg',
      'gkywwwwykg',
      '.kgywwygk.',
      '..kgyygk..',
      '.g.kggk.g.',
      '....gg....'
    ],
    { k: INK, g: '#f59e0b', y: '#ffd84d', w: '#fffbe0' }
  ),
  hourglass_dew: pixelSvg(
    [
      '..kkkkkk..',
      '..kggggk..',
      '...kbbk...',
      '..kbbbbk..',
      '.kbbllbbk.',
      '.kbbbbbbk.',
      '..kkkkkk..'
    ],
    { k: INK, g: '#ffd34d', b: '#2fc97e', l: '#b8ffd9' }
  ),
  scholars_lens: pixelSvg(
    [
      '..kkkkk...',
      '.kgggggk..',
      'kgbllbbgk.',
      'kgblbbbgk.',
      '.kgggggk..',
      '......kgk.',
      '.......kk.'
    ],
    { k: INK, g: '#ffd34d', b: '#4da6ff', l: '#d6ecff' }
  ),
  aegis_feather: pixelSvg(
    [
      '.....kkk..',
      '....krrk..',
      '...krggk..',
      '..krggk...',
      '.krgwk....',
      '.kwwk.....',
      'kk........'
    ],
    { k: INK, r: '#ff6b4a', g: '#ffd34d', w: '#fff4cc' }
  ),
  boss_crest: pixelSvg(
    [
      '.k..kk..k.',
      'kgkkggkkgk',
      'kggggggggk',
      '.kgbbbbgk.',
      '.kgbwwbgk.',
      '..kgbbgk..',
      '...kggk...',
      '....kk....'
    ],
    { k: INK, g: '#ffd34d', b: '#3d7be0', w: '#ffffff' }
  ),
  // Recipe output marker for Forge Black AI Card recipes.
  black_card: pixelSvg(
    [
      '.kkkkkkk.',
      'kmmmmmmmk',
      'kmsssssmk',
      'kmswwssmk',
      'kmssssmmk',
      'kmsssssmk',
      'kmmmmmmmk',
      'kmmgggmmk',
      'kmmmmmmmk',
      '.kkkkkkk.'
    ],
    { k: INK, m: '#1f2433', s: '#3a4257', w: '#9aa6bf', g: '#ffd34d' }
  ),
  chest: pixelSvg(
    [
      '.kkkkkkkk.',
      'kbbbbbbbbk',
      'kbggggggbk',
      'kbbbbbbbbk',
      'kgggyygggk',
      'kbbbggbbbk',
      'kbbbbbbbbk',
      '.kkkkkkkk.'
    ],
    { k: INK, b: '#6e3b1d', g: '#ffd34d', y: '#fff4b8' }
  ),
  coins: pixelSvg(
    [
      '..kkkkk...',
      '.kgggggk..',
      'kgwwggggk.',
      'kggyyyygk.',
      'kggyyyygk.',
      '.kgggggk..',
      '..kkkkk...'
    ],
    { k: INK, g: '#e3a519', y: '#ffd34d', w: '#fff6c2' }
  ),
  seal: pixelSvg(
    [
      '..kkkkk...',
      '.krrrrrk..',
      'krpppppprk',
      'krpwwwpprk',
      'krpppppprk',
      '.krrrrrk..',
      '..krrk....',
      '..k..k....'
    ],
    { k: INK, r: '#d12c68', p: '#ff6ca3', w: '#ffe3ee' }
  )
};

// Crafted avatar clothes, cut from the avatar's own art.
Object.assign(SATCHEL_ICONS, {
  avatar_headphones: '/img/avatar-items/avatar_headphones.png',
  avatar_hanbok: '/img/avatar-items/avatar_hanbok.png',
  avatar_wizard_hat: '/img/avatar-items/avatar_wizard_hat.png',
  avatar_ink_robe: '/img/avatar-items/avatar_ink_robe.png',
  avatar_guardian_armor: '/img/avatar-items/avatar_guardian_armor.png',
  avatar_gem_crown: '/img/avatar-items/avatar_gem_crown.png'
});

export function getSatchelIconUri(iconKey: string | undefined): string {
  if (!iconKey) return SATCHEL_ICONS.ink_dust;
  return SATCHEL_ICONS[iconKey] || SATCHEL_ICONS.ink_dust;
}
