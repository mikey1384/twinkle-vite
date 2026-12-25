// Member avatar catalogue: every choice, what unlocks it, and the rules that
// decide whether a design is allowed. Pure and dependency-free, because the
// website runs this same file (twinkle-vite src/components/Avatar/catalog.ts).
// Keep the two copies byte-identical; test/avatar.test.ts checks them.

export type FrameKey =
  | 'iron'
  | 'bronze'
  | 'silver'
  | 'sapphire'
  | 'gold'
  | 'platinum';

// The same XP steps as the profile themes (Mikey 2026-12-25). Highest last.
export const AVATAR_FRAMES: ReadonlyArray<{
  key: FrameKey;
  label: string;
  xp: number;
  theme: string;
  unlocks: string;
}> = [
  {
    key: 'iron',
    label: 'Iron',
    xp: 35_000,
    theme: 'black',
    unlocks: 'Deep hair and clothes colors'
  },
  {
    key: 'bronze',
    label: 'Bronze',
    xp: 100_000,
    theme: 'purple',
    unlocks: 'Bright hair colors'
  },
  {
    key: 'silver',
    label: 'Silver wings',
    xp: 500_000,
    theme: 'darkBlue',
    unlocks: 'Blazer'
  },
  {
    key: 'sapphire',
    label: 'Sapphire',
    xp: 1_000_000,
    theme: 'vantaBlack',
    unlocks: 'Picture backgrounds'
  },
  {
    key: 'gold',
    label: 'Gold dragon',
    xp: 10_000_000,
    theme: 'gold',
    unlocks: 'Gold trim on any outfit'
  },
  {
    key: 'platinum',
    label: 'Platinum dragon',
    xp: 100_000_000,
    theme: 'platinum',
    unlocks: 'Violet glow on your profile card'
  }
];

const XP: Record<FrameKey, number> = Object.fromEntries(
  AVATAR_FRAMES.map((frame) => [frame.key, frame.xp])
) as Record<FrameKey, number>;

// A frame is always the member's own choice (Mikey 2026-12-25). 'auto' wears
// the best frame earned, which is how everyone starts. 'off' wears none, for
// every viewer, and stays off however much XP is earned later. Any earned
// frame can also be worn instead of a higher one.
export type FrameChoice = 'auto' | 'off' | FrameKey;

export function bestFrame(twinkleXP: unknown): FrameKey | null {
  const xp = Number(twinkleXP) || 0;
  let best: FrameKey | null = null;
  for (const frame of AVATAR_FRAMES) if (xp >= frame.xp) best = frame.key;
  return best;
}

export function isFrameChoice(value: unknown): value is FrameChoice {
  return (
    value === 'auto' ||
    value === 'off' ||
    AVATAR_FRAMES.some((frame) => frame.key === value)
  );
}

export function canWearFrame(choice: FrameChoice, twinkleXP: unknown) {
  return (
    choice === 'auto' ||
    choice === 'off' ||
    (Number(twinkleXP) || 0) >= XP[choice]
  );
}

// XP decides what can be shown: a frame above the member's XP never is.
export function wornFrame(choice: unknown, twinkleXP: unknown): FrameKey | null {
  if (choice === 'off') return null;
  const best = bestFrame(twinkleXP);
  if (!best || !isFrameChoice(choice)) return best;
  if (choice === 'auto' || choice === 'off') return best;
  return XP[choice] <= XP[best] ? choice : best;
}

export interface AvatarOption {
  id: string;
  label: string;
  // Flat colors for this choice: base first, then its shade or highlight.
  colors?: string[];
  group?: string;
  xp?: number;
  item?: string;
}

// 18 skin tones from very fair to very deep, with cool, neutral and warm ones.
// The second color is the shadow and the blush.
export const SKINS: AvatarOption[] = [
  { id: 'porcelain', label: 'Porcelain', colors: ['#ffe9dc', '#f6bfa9'] },
  { id: 'ivory', label: 'Ivory', colors: ['#ffe1c9', '#f4b492'] },
  { id: 'rose', label: 'Rose', colors: ['#fcd3c1', '#ee9f8a'] },
  { id: 'peach', label: 'Peach', colors: ['#ffd5a9', '#f7a573'] },
  { id: 'sand', label: 'Sand', colors: ['#f6cd9f', '#e39f68'] },
  { id: 'beige', label: 'Beige', colors: ['#ecc095', '#d59562'] },
  { id: 'honey', label: 'Honey', colors: ['#e6b27a', '#cb864a'] },
  { id: 'golden', label: 'Golden', colors: ['#dca367', '#bf773a'] },
  { id: 'olive', label: 'Olive', colors: ['#cda06c', '#ac7845'] },
  { id: 'tan', label: 'Tan', colors: ['#cb9060', '#a9683b'] },
  { id: 'caramel', label: 'Caramel', colors: ['#bd7f50', '#985a31'] },
  { id: 'amber', label: 'Amber', colors: ['#ad6f3e', '#874c25'] },
  { id: 'chestnut', label: 'Chestnut', colors: ['#9d6340', '#774327'] },
  { id: 'umber', label: 'Umber', colors: ['#8a5537', '#673822'] },
  { id: 'cocoa', label: 'Cocoa', colors: ['#784930', '#57301e'] },
  { id: 'espresso', label: 'Espresso', colors: ['#6c422e', '#4c2a1c'] },
  { id: 'mahogany', label: 'Mahogany', colors: ['#61392b', '#43241a'] },
  { id: 'ebony', label: 'Ebony', colors: ['#553126', '#3a1e17'] }
];

const DEEP = XP.iron;
const BRIGHT = XP.bronze;

export const HAIR_COLORS: AvatarOption[] = [
  { id: 'charcoal', label: 'Charcoal', colors: ['#463e3d', '#7c6456'] },
  { id: 'jet', label: 'Jet black', colors: ['#26242b', '#4d4c5c'] },
  { id: 'espresso', label: 'Dark brown', colors: ['#4a2f24', '#7b5241'] },
  { id: 'brown', label: 'Brown', colors: ['#6b4229', '#a06c45'] },
  { id: 'chestnut', label: 'Chestnut', colors: ['#84492c', '#bb784b'] },
  { id: 'light-brown', label: 'Light brown', colors: ['#9a6d43', '#c99c69'] },
  { id: 'dark-blonde', label: 'Dark blonde', colors: ['#b48a4c', '#dcb878'] },
  { id: 'blonde', label: 'Blonde', colors: ['#dcae52', '#f8dc93'] },
  { id: 'platinum', label: 'Platinum blonde', colors: ['#ebd9a9', '#fff6da'] },
  { id: 'strawberry', label: 'Strawberry', colors: ['#d58b57', '#f3ba87'] },
  { id: 'ginger', label: 'Ginger', colors: ['#c0562a', '#ea8c52'] },
  { id: 'auburn', label: 'Auburn', colors: ['#7c2f22', '#b25640'] },
  { id: 'grey', label: 'Grey', colors: ['#7f828b', '#abafb8'] },
  { id: 'silver', label: 'Silver', colors: ['#b0b4c0', '#e0e3eb'] },
  { id: 'white', label: 'White', colors: ['#e6e4e1', '#ffffff'] },
  { id: 'midnight', label: 'Midnight', colors: ['#2b3767', '#50619f'], xp: DEEP },
  { id: 'wine', label: 'Wine', colors: ['#6b2241', '#a04369'], xp: DEEP },
  { id: 'forest', label: 'Forest', colors: ['#28553f', '#4b876a'], xp: DEEP },
  { id: 'plum', label: 'Plum', colors: ['#523069', '#815b9c'], xp: DEEP },
  { id: 'pink', label: 'Pink', colors: ['#e0709f', '#fbb0cd'], xp: BRIGHT },
  { id: 'coral', label: 'Coral', colors: ['#ee6f5e', '#ffab98'], xp: BRIGHT },
  { id: 'mint', label: 'Mint', colors: ['#55bd9c', '#a2ebd2'], xp: BRIGHT },
  { id: 'sky', label: 'Sky', colors: ['#4a8fe0', '#96c8fb'], xp: BRIGHT },
  { id: 'violet', label: 'Violet', colors: ['#8a63dd', '#bfa3fa'], xp: BRIGHT },
  { id: 'lime', label: 'Lime', colors: ['#93bf3c', '#cde986'], xp: BRIGHT }
];

export const HAIRS: AvatarOption[] = [
  { id: 'default', label: 'Tousled', group: 'Short' },
  { id: 'buzz', label: 'Buzz cut', group: 'Short' },
  { id: 'crew', label: 'Crew cut', group: 'Short' },
  { id: 'crop', label: 'Textured crop', group: 'Short' },
  { id: 'swept', label: 'Swept', group: 'Short' },
  { id: 'pixie', label: 'Pixie', group: 'Short' },
  { id: 'bowl', label: 'Bowl cut', group: 'Short' },
  { id: 'quiff', label: 'Quiff', group: 'Short' },
  { id: 'spiky', label: 'Spiky', group: 'Short' },
  { id: 'mohawk', label: 'Mohawk', group: 'Short' },
  { id: 'balding', label: 'Bald on top', group: 'Short' },
  { id: 'bald', label: 'Bald', group: 'Short' },
  { id: 'bob', label: 'Bob', group: 'Medium' },
  { id: 'bob-fringe', label: 'Bob and fringe', group: 'Medium' },
  { id: 'wavy', label: 'Wavy', group: 'Medium' },
  { id: 'wolf', label: 'Wolf cut', group: 'Medium' },
  { id: 'long', label: 'Long straight', group: 'Long' },
  { id: 'side-part', label: 'Side part', group: 'Long' },
  { id: 'hime', label: 'Blunt fringe', group: 'Long' },
  { id: 'long-wavy', label: 'Long waves', group: 'Long' },
  { id: 'half-up', label: 'Half up', group: 'Long' },
  { id: 'curly', label: 'Curly', group: 'Curly and coily' },
  { id: 'long-curls', label: 'Long curls', group: 'Curly and coily' },
  { id: 'coils', label: 'Short coils', group: 'Curly and coily' },
  { id: 'afro', label: 'Afro', group: 'Curly and coily' },
  { id: 'puffs', label: 'Afro puffs', group: 'Curly and coily' },
  { id: 'hightop', label: 'High top', group: 'Curly and coily' },
  { id: 'cornrows', label: 'Cornrows', group: 'Braids and locs' },
  { id: 'box-braids', label: 'Box braids', group: 'Braids and locs' },
  { id: 'two-braids', label: 'Two braids', group: 'Braids and locs' },
  { id: 'side-braid', label: 'Side braid', group: 'Braids and locs' },
  { id: 'crown-braid', label: 'Crown braid', group: 'Braids and locs' },
  { id: 'twists', label: 'Twists', group: 'Braids and locs' },
  { id: 'locs', label: 'Locs', group: 'Braids and locs' },
  { id: 'topknot', label: 'Top knot', group: 'Tied up' },
  { id: 'top-bun', label: 'High bun', group: 'Tied up' },
  { id: 'buns', label: 'Two buns', group: 'Tied up' },
  { id: 'high-pony', label: 'High ponytail', group: 'Tied up' },
  { id: 'side-pony', label: 'Side ponytail', group: 'Tied up' },
  { id: 'twintails', label: 'Twin tails', group: 'Tied up' },
  { id: 'hijab', label: 'Hijab', group: 'Covered' },
  { id: 'turban', label: 'Turban', group: 'Covered' },
  { id: 'headwrap', label: 'Head wrap', group: 'Covered' },
  { id: 'bandana', label: 'Bandana', group: 'Covered' },
  { id: 'beanie', label: 'Beanie', group: 'Covered' }
];

export const COVERED_HAIR = new Set(
  HAIRS.filter((hair) => hair.group === 'Covered').map((hair) => hair.id)
);

// Eyes come with their eyebrows.
export const EYES: AvatarOption[] = [
  { id: 'square', label: 'Classic' },
  { id: 'round', label: 'Round' },
  { id: 'lashes', label: 'Lashes' },
  { id: 'hooded', label: 'Almond' },
  { id: 'narrow', label: 'Calm' },
  { id: 'gentle', label: 'Gentle' },
  { id: 'happy', label: 'Happy' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'determined', label: 'Determined' },
  { id: 'worried', label: 'Worried' },
  { id: 'wink', label: 'Wink' }
];

export const EYE_COLORS: AvatarOption[] = [
  { id: 'dark', label: 'Dark brown', colors: ['#2f1711'] },
  { id: 'brown', label: 'Brown', colors: ['#6a3a1d'] },
  { id: 'amber', label: 'Amber', colors: ['#a5661b'] },
  { id: 'hazel', label: 'Hazel', colors: ['#6f6a26'] },
  { id: 'green', label: 'Green', colors: ['#2f7446'] },
  { id: 'blue', label: 'Blue', colors: ['#2c62a8'] },
  { id: 'grey', label: 'Grey', colors: ['#5d6b7a'] },
  { id: 'violet', label: 'Violet', colors: ['#69489f'] }
];

export const MOUTHS: AvatarOption[] = [
  { id: 'smile', label: 'Smile' },
  { id: 'soft', label: 'Small smile' },
  { id: 'wide', label: 'Wide smile' },
  { id: 'grin', label: 'Grin' },
  { id: 'laugh', label: 'Big laugh' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'flat', label: 'Flat' },
  { id: 'tiny', label: 'Tiny' },
  { id: 'oh', label: 'Oh!' },
  { id: 'wavy', label: 'Wobbly' },
  { id: 'tongue', label: 'Tongue out' }
];

export const BEARDS: AvatarOption[] = [
  { id: 'none', label: 'None' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'moustache', label: 'Moustache' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'short', label: 'Short beard' },
  { id: 'full', label: 'Full beard' }
];

export const GLASSES: AvatarOption[] = [
  { id: 'none', label: 'None' },
  { id: 'round', label: 'Round' },
  { id: 'big', label: 'Big round' },
  { id: 'square', label: 'Square' },
  { id: 'rect', label: 'Rectangle' },
  { id: 'cateye', label: 'Cat-eye' },
  { id: 'halfrim', label: 'Half rim' },
  { id: 'aviator', label: 'Aviator' },
  { id: 'sun', label: 'Sunglasses' }
];

export const GLASSES_COLORS: AvatarOption[] = [
  { id: 'gold', label: 'Gold', colors: ['#c9912f'] },
  { id: 'black', label: 'Black', colors: ['#2a2630'] },
  { id: 'silver', label: 'Silver', colors: ['#a7afbd'] },
  { id: 'tortoise', label: 'Tortoiseshell', colors: ['#643618'] },
  { id: 'red', label: 'Red', colors: ['#c43f44'] },
  { id: 'blue', label: 'Blue', colors: ['#3b6fc4'] },
  { id: 'pink', label: 'Pink', colors: ['#dd7ba6'] }
];

// Tops and head coverings share these: base, shade, highlight.
export const CLOTH_COLORS: AvatarOption[] = [
  { id: 'slate', label: 'Slate', colors: ['#9aaabc', '#738294', '#c3cedb'] },
  { id: 'cream', label: 'Cream', colors: ['#efe3c8', '#cbb890', '#fff8e8'] },
  { id: 'white', label: 'White', colors: ['#eceef2', '#bcc3cf', '#ffffff'] },
  { id: 'rose', label: 'Rose', colors: ['#e58fa8', '#bf6480', '#f9c0cf'] },
  { id: 'red', label: 'Red', colors: ['#cc5049', '#98332f', '#ec857c'] },
  { id: 'orange', label: 'Orange', colors: ['#e2924c', '#b4682b', '#f7bf88'] },
  { id: 'yellow', label: 'Yellow', colors: ['#e8c354', '#b99230', '#f9e08f'] },
  { id: 'green', label: 'Green', colors: ['#66a873', '#43794f', '#98cda1'] },
  { id: 'teal', label: 'Teal', colors: ['#4f9a9a', '#35706f', '#86c4c0'] },
  { id: 'blue', label: 'Blue', colors: ['#5b8fd6', '#3b67a5', '#94bbee'] },
  { id: 'lilac', label: 'Lilac', colors: ['#a990d0', '#7d65a5', '#cfbdea'] },
  { id: 'brown', label: 'Brown', colors: ['#93694d', '#6b4833', '#bb9478'] },
  { id: 'black', label: 'Black', colors: ['#4d4c58', '#34333e', '#74737f'] },
  { id: 'navy', label: 'Navy', colors: ['#344a78', '#223358', '#5a72a4'], xp: DEEP },
  { id: 'wine', label: 'Wine', colors: ['#7c2f46', '#571d2f', '#a7566d'], xp: DEEP },
  { id: 'forest', label: 'Forest', colors: ['#345f4a', '#214233', '#5a8a72'], xp: DEEP },
  { id: 'plum', label: 'Plum', colors: ['#5d3a73', '#412752', '#8762a0'], xp: DEEP }
];

export const OUTFITS: AvatarOption[] = [
  { id: 'hoodie', label: 'Hoodie' },
  { id: 'tee', label: 'T-shirt' },
  { id: 'sweater', label: 'Knit sweater' },
  { id: 'stripes', label: 'Striped sweater' },
  { id: 'shirt', label: 'Shirt' },
  { id: 'overalls', label: 'Overalls' },
  { id: 'cardigan', label: 'Cardigan' },
  { id: 'blazer', label: 'Blazer', xp: XP.silver },
  { id: 'hanbok', label: 'Hanbok', item: 'avatar_hanbok' },
  { id: 'ink-robe', label: 'Ink-mage robe', item: 'avatar_ink_robe' },
  { id: 'guardian', label: 'Guardian armor', item: 'avatar_guardian_armor' }
];

// These outfits are drawn in their own colors.
export const FIXED_COLOR_OUTFITS = new Set([
  'blazer',
  'hanbok',
  'ink-robe',
  'guardian'
]);

export const EXTRAS: AvatarOption[] = [
  { id: 'none', label: 'None' },
  { id: 'headphones', label: 'Headphones', item: 'avatar_headphones' },
  { id: 'wizard-hat', label: 'Wizard hat', item: 'avatar_wizard_hat' },
  { id: 'crown', label: 'Gem crown', item: 'avatar_gem_crown' }
];

// Free for everyone from the start (Mikey 2026-12-26). One thing on the head at
// a time: a crafted piece in ‘extra’ goes before these.
export const HEADWEAR: AvatarOption[] = [
  { id: 'none', label: 'None' },
  { id: 'cap', label: 'Cap' },
  { id: 'bow', label: 'Hair bow' },
  { id: 'clip', label: 'Hair clip' }
];

export const EARRINGS: AvatarOption[] = [
  { id: 'none', label: 'None' },
  { id: 'studs', label: 'Studs' },
  { id: 'hoops', label: 'Small hoops' }
];

export const SCARVES: AvatarOption[] = [
  { id: 'none', label: 'None' },
  { id: 'scarf', label: 'Scarf' }
];

// Hair too short to hold a bow or a clip.
const SHORT_HAIR = ['bald', 'balding', 'buzz', 'mohawk'];

// Whether a hairstyle or head covering has room for a free piece.
export function headwearFits(id: string, hair: string) {
  if (id === 'none') return true;
  if (COVERED_HAIR.has(hair)) return false;
  if (id === 'cap') return true;
  return !SHORT_HAIR.includes(hair) && !(id === 'clip' && hair === 'cornrows');
}

// What is really on the head. A choice that doesn’t fit right now stays saved
// and comes back with a hairstyle it fits.
export function wornHeadwear(design: AvatarDesign) {
  return design.extra === 'none' && headwearFits(design.headwear, design.hair)
    ? design.headwear
    : 'none';
}

export function canWearScarf(design: AvatarDesign) {
  return design.hair !== 'hijab';
}

export function canWearEarrings(design: AvatarDesign) {
  return design.hair !== 'hijab' && design.extra !== 'headphones';
}

export const BACKGROUNDS: AvatarOption[] = [
  { id: 'sky', label: 'Sky', colors: ['#dff0fd'] },
  { id: 'peach', label: 'Peach', colors: ['#fde0cc'], xp: XP.sapphire },
  { id: 'butter', label: 'Butter', colors: ['#fbeebb'], xp: XP.sapphire },
  { id: 'mint', label: 'Mint', colors: ['#cfeedd'], xp: XP.sapphire },
  { id: 'lilac', label: 'Lilac', colors: ['#e4dbf8'], xp: XP.sapphire },
  { id: 'rose', label: 'Rose', colors: ['#fbd9e2'], xp: XP.sapphire },
  { id: 'dusk', label: 'Dusk', colors: ['#6c78a8'], xp: XP.sapphire },
  { id: 'night', label: 'Night', colors: ['#2b3354'], xp: XP.sapphire }
];

export const GOLD_TRIM_XP = XP.gold;

export interface AvatarDesign {
  skin: string;
  hair: string;
  hairColor: string;
  coverColor: string;
  eyes: string;
  eyeColor: string;
  mouth: string;
  beard: string;
  glasses: string;
  glassesColor: string;
  freckles: boolean;
  hearingAid: boolean;
  outfit: string;
  outfitColor: string;
  goldTrim: boolean;
  extra: string;
  background: string;
  headwear: string;
  headwearColor: string;
  earrings: string;
  scarf: string;
  scarfColor: string;
}

// Exactly today's default picture.
export const DEFAULT_AVATAR: Readonly<AvatarDesign> = Object.freeze({
  skin: 'peach',
  hair: 'default',
  hairColor: 'charcoal',
  coverColor: 'teal',
  eyes: 'square',
  eyeColor: 'dark',
  mouth: 'smile',
  beard: 'none',
  glasses: 'none',
  glassesColor: 'gold',
  freckles: false,
  hearingAid: false,
  outfit: 'hoodie',
  outfitColor: 'slate',
  goldTrim: false,
  extra: 'none',
  background: 'sky',
  headwear: 'none',
  headwearColor: 'red',
  earrings: 'none',
  scarf: 'none',
  scarfColor: 'red'
});

// Choices added after release 1. A page from before doesn’t send them; the
// server then keeps what is saved.
export const ADDED_CHOICES = [
  'headwear',
  'headwearColor',
  'earrings',
  'scarf',
  'scarfColor'
] as const;

export const AVATAR_CHOICES: Record<string, AvatarOption[]> = {
  skin: SKINS,
  hair: HAIRS,
  hairColor: HAIR_COLORS,
  coverColor: CLOTH_COLORS,
  eyes: EYES,
  eyeColor: EYE_COLORS,
  mouth: MOUTHS,
  beard: BEARDS,
  glasses: GLASSES,
  glassesColor: GLASSES_COLORS,
  outfit: OUTFITS,
  outfitColor: CLOTH_COLORS,
  extra: EXTRAS,
  background: BACKGROUNDS,
  headwear: HEADWEAR,
  headwearColor: CLOTH_COLORS,
  earrings: EARRINGS,
  scarf: SCARVES,
  scarfColor: CLOTH_COLORS
};
const FLAGS = ['freckles', 'hearingAid', 'goldTrim'] as const;

export function findOption(list: AvatarOption[], id: unknown) {
  return list.find((option) => option.id === id);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};
}

// Complete a stored design. An option that no longer exists falls back to the
// default, so an old design can always be drawn.
export function readDesign(value: unknown): AvatarDesign {
  const input = record(value);
  const design: any = { ...DEFAULT_AVATAR };
  for (const [key, list] of Object.entries(AVATAR_CHOICES))
    if (findOption(list, input[key])) design[key] = input[key];
  for (const key of FLAGS) design[key] = input[key] === true;
  return design;
}

export interface DesignProblem {
  code: 'INVALID_AVATAR' | 'AVATAR_LOCKED';
  message: string;
}

// The Satchel items a design wears.
export function wornItems(design: AvatarDesign): string[] {
  return [
    findOption(OUTFITS, design.outfit)?.item,
    findOption(EXTRAS, design.extra)?.item
  ]
    .filter((slug): slug is string => Boolean(slug))
    .sort();
}

// A save must name every choice with a real option, and the member's XP must
// reach each one. Ownership of crafted clothes is checked separately, under
// the inventory lock.
export function findDesignProblem(
  value: unknown,
  twinkleXP: unknown
): DesignProblem | null {
  const input = record(value);
  const xp = Number(twinkleXP) || 0;
  const unknownChoice: DesignProblem = {
    code: 'INVALID_AVATAR',
    message: 'That avatar choice doesn’t exist. Reload Twinkle and try again.'
  };
  for (const [key, list] of Object.entries(AVATAR_CHOICES)) {
    if (input[key] === undefined && ADDED_CHOICES.some((added) => added === key))
      continue;
    const option = findOption(list, input[key]);
    if (!option) return unknownChoice;
    if (option.xp && xp < option.xp) return locked(option.label, option.xp);
  }
  for (const key of FLAGS)
    if (typeof input[key] !== 'boolean') return unknownChoice;
  if (input.goldTrim === true && xp < GOLD_TRIM_XP)
    return locked('Gold trim', GOLD_TRIM_XP);
  return null;
}

function locked(label: string, xp: number): DesignProblem {
  return {
    code: 'AVATAR_LOCKED',
    message: `${label} unlocks at ${formatXP(xp)} XP.`
  };
}

export function formatXP(xp: number) {
  return String(xp).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function wornItemMessage(itemName: string, editorOpen = true) {
  if (!editorOpen)
    return `You’re wearing your ${itemName}, and My avatar is closed for the moment. You can trade it once My avatar is back.`;
  return `You’re wearing your ${itemName}. Take it off in My avatar, then you can trade it.`;
}
