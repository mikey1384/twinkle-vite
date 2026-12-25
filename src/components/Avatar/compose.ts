// Draws a member avatar from its layers, pixel by pixel, on the default
// avatar's own 128 x 128 grid. Pure and dependency-free: the website runs this
// same file (twinkle-vite src/components/Avatar/compose.ts) so the editor and
// the saved picture can never differ. Keep the two copies byte-identical.
import {
  BACKGROUNDS,
  canWearEarrings,
  canWearScarf,
  CLOTH_COLORS,
  COVERED_HAIR,
  EYE_COLORS,
  findOption,
  GLASSES_COLORS,
  HAIR_COLORS,
  SKINS,
  wornHeadwear,
  type AvatarDesign
} from './catalog';

export const AVATAR_SIZE = 128;

// A layer is a run-length string over the grid. Letters index `colors`
// ('.' is empty). A color is either fixed (#rrggbb) or a role that takes the
// member's choice: s0 s1 skin, h0 h1 hair, c0 c1 c2 cloth, e0 eyes, g0 glasses,
// h2 hair thin on skin, b0 background, k0 the dark line used inside the face and k1 its soft half.
export interface AvatarLayer {
  colors: string[];
  runs: string;
}

export interface AvatarArt {
  version: number;
  layers: Record<string, AvatarLayer>;
  // How each hairstyle meets things worn on the head.
  // top: the row where the hair starts above the forehead
  hairTop: Record<string, number>;
  // Where a bow and a clip sit on each hairstyle: left, top. Missing: that
  // hairstyle has nothing to hold one.
  bowAt: Record<string, number[]>;
  clipAt: Record<string, number[]>;
  // Beside a hat's brim, hair above this row is hidden with the rest.
  hatBrim: number;
  // Rows at the top of the headphones that follow the height of the hair.
  bandRows: number;
}

type Roles = Record<string, string>;
const decoded = new WeakMap<AvatarLayer, Int8Array>();

function pixels(layer: AvatarLayer): Int8Array {
  const known = decoded.get(layer);
  if (known) return known;
  const out = new Int8Array(AVATAR_SIZE * AVATAR_SIZE).fill(-1);
  let at = 0;
  for (const [, letter, count] of layer.runs.matchAll(/([.A-Z])(\d*)/g)) {
    const run = Number(count || 1);
    if (letter !== '.') out.fill(letter.charCodeAt(0) - 65, at, at + run);
    at += run;
  }
  decoded.set(layer, out);
  return out;
}

function rgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

// The soft end of a brow, or stubble: `amount` of the first color on skin.
function mix(color: string, skin: string, amount: number) {
  const [a, b] = [rgb(color), rgb(skin)];
  return `#${a
    .map((value, i) =>
      Math.round(value * amount + b[i] * (1 - amount))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
}

const LINE = '#2f1711';
const GOLD = '#e2b13c';
// Background trapped inside the drawing, up to this many pixels, is a gap
// between two layers, not a real opening like the one inside a ponytail.
const PINHOLE = 12;

export function composeAvatar(
  design: AvatarDesign,
  art: AvatarArt
): Uint8ClampedArray<ArrayBuffer> {
  const data = new Uint8ClampedArray(AVATAR_SIZE * AVATAR_SIZE * 4);
  const skin = findOption(SKINS, design.skin)!.colors!;
  const hair = findOption(HAIR_COLORS, design.hairColor)!.colors!;
  const outfit = findOption(CLOTH_COLORS, design.outfitColor)!.colors!;
  const cover = findOption(CLOTH_COLORS, design.coverColor)!.colors!;
  // On deep skin the brown line would disappear, so the face is drawn darker.
  const line = SKINS.findIndex(({ id }) => id === design.skin) >= 14 ? '#0d0403' : LINE;
  const background = findOption(BACKGROUNDS, design.background)!.colors![0];
  const roles: Roles = {
    b0: background,
    s0: skin[0],
    s1: skin[1],
    h0: hair[0],
    h1: hair[1],
    h2: mix(hair[0], skin[0], 0.4),
    c0: outfit[0],
    c1: outfit[1],
    c2: outfit[2],
    e0:
      design.eyeColor === 'dark'
        ? line
        : findOption(EYE_COLORS, design.eyeColor)!.colors![0],
    g0: findOption(GLASSES_COLORS, design.glassesColor)!.colors![0],
    k0: line,
    k1: mix(line, skin[0], 0.66)
  };
  const coverRoles = { ...roles, c0: cover[0], c1: cover[1], c2: cover[2] };
  const color = (id: string) => {
    const [c0, c1, c2] = findOption(CLOTH_COLORS, id)!.colors!;
    return { ...roles, c0, c1, c2 };
  };
  const covered = COVERED_HAIR.has(design.hair);
  const headwear = wornHeadwear(design);

  const drawn = new Uint8Array(AVATAR_SIZE * AVATAR_SIZE);
  const backdrop = rgb(background);
  for (let i = 0; i < data.length; i += 4) put(i, backdrop);

  draw('body');
  if (design.freckles) draw('freckles');
  draw(`eyes-${design.eyes}`);
  draw(`mouth-${design.mouth}`);
  if (design.beard === 'stubble' || design.beard === 'moustache')
    draw(`beard-${design.beard}`);
  draw(`outfit-${design.outfit}`);
  if (design.goldTrim) draw(`trim-${design.outfit}`, { ...roles, t0: GOLD });
  if (design.scarf !== 'none' && canWearScarf(design))
    draw(`scarf-${design.scarf}`, color(design.scarfColor));
  if (design.beard !== 'none' && design.beard !== 'stubble' && design.beard !== 'moustache')
    draw(`beard-${design.beard}`);
  if (design.hair !== 'bald')
    draw(
      `hair-${design.hair}`,
      covered ? coverRoles : roles,
      0,
      AVATAR_SIZE,
      0,
      design.extra === 'wizard-hat'
        ? underTheHat('extra-wizard-hat')
        : headwear === 'cap'
          ? underTheHat('wear-cap')
          : undefined
    );
  if (design.hearingAid && design.hair !== 'hijab') draw('hearing-aid');
  if (design.earrings !== 'none' && canWearEarrings(design))
    draw(`earrings-${design.earrings}`);
  if (design.glasses !== 'none') draw(`glasses-${design.glasses}`);
  drawHeadwear();
  drawExtra();
  fillPinholes();
  return data;

  function put(i: number, color: [number, number, number]) {
    data[i] = color[0];
    data[i + 1] = color[1];
    data[i + 2] = color[2];
    data[i + 3] = 255;
  }

  function draw(
    name: string,
    use: Roles = roles,
    fromRow = 0,
    toRow = AVATAR_SIZE,
    shift = 0,
    // The first row to draw in each column.
    startsAt?: number[],
    right = 0
  ) {
    const layer = art.layers[name];
    if (!layer) return;
    const colors = layer.colors.map((color) =>
      rgb(color[0] === '#' ? color : use[color])
    );
    const map = pixels(layer);
    for (let y = fromRow; y < toRow; y++) {
      const row = y + shift;
      if (row < 0 || row >= AVATAR_SIZE) continue;
      for (let x = 0; x < AVATAR_SIZE; x++) {
        const index = map[y * AVATAR_SIZE + x];
        if (index >= 0 && !(startsAt && y < startsAt[x])) {
          // b0 is background showing where the hair is narrower than the head.
          const at = row * AVATAR_SIZE + x + right;
          drawn[at] = layer.colors[index] === 'b0' ? 0 : 1;
          put(at * 4, colors[index]);
        }
      }
    }
  }

  // Layers drawn apart can leave specks of background where they meet. Each
  // speck takes the color most of its neighbors have.
  function fillPinholes() {
    const seen = drawn.slice();
    const near = (at: number) => {
      const x = at % AVATAR_SIZE;
      return [
        ...(x > 0 ? [at - 1] : []),
        ...(x < AVATAR_SIZE - 1 ? [at + 1] : []),
        ...(at >= AVATAR_SIZE ? [at - AVATAR_SIZE] : []),
        ...(at < seen.length - AVATAR_SIZE ? [at + AVATAR_SIZE] : [])
      ];
    };
    for (let start = 0; start < seen.length; start++) {
      if (seen[start]) continue;
      const area = [start];
      seen[start] = 1;
      let open = false;
      for (let i = 0; i < area.length; i++) {
        const next = near(area[i]);
        if (next.length < 4) open = true;
        for (const at of next)
          if (!seen[at]) {
            seen[at] = 1;
            area.push(at);
          }
      }
      if (open || area.length > PINHOLE) continue;
      while (area.some((at) => !drawn[at]))
        for (const at of area) {
          if (drawn[at]) continue;
          const colors = near(at)
            .filter((other) => drawn[other])
            .map((other) => [...data.slice(other * 4, other * 4 + 3)].join());
          if (!colors.length) continue;
          const most = colors.reduce((a, b) =>
            colors.filter((c) => c === b).length >
            colors.filter((c) => c === a).length
              ? b
              : a
          );
          drawn[at] = 1;
          put(at * 4, most.split(',').map(Number) as [number, number, number]);
        }
    }
  }

  // Hair shows only below the hat, so any style tucks into it.
  function underTheHat(hat: string) {
    const layer = art.layers[hat];
    const map = pixels(layer);
    return Array.from({ length: AVATAR_SIZE }, (_, x) => {
      for (let y = AVATAR_SIZE - 1; y >= 0; y--)
        if (map[y * AVATAR_SIZE + x] >= 0) return y;
      return art.hatBrim;
    });
  }

  function drawHeadwear() {
    const use = color(design.headwearColor);
    if (headwear === 'cap') draw('wear-cap', use);
    const at = headwear === 'bow' ? art.bowAt : headwear === 'clip' ? art.clipAt : {};
    if (at[design.hair]) draw(`wear-${headwear}`, use, 0, AVATAR_SIZE, at[design.hair][1], undefined, at[design.hair][0]);
  }

  // Things worn on the head sit on the hair that is there: lower on a buzz
  // cut, higher on an afro.
  function drawExtra() {
    const lift = (art.hairTop[design.hair] ?? 19) - art.hairTop.default;
    if (design.extra === 'crown') draw('extra-crown', roles, 0, AVATAR_SIZE, lift);
    if (design.extra === 'wizard-hat') draw('extra-wizard-hat');
    if (design.extra === 'headphones') {
      const drop = Math.max(0, lift);
      draw('extra-headphones', roles, 0, art.bandRows, drop);
      draw('extra-headphones', roles, art.bandRows + drop);
    }
  }
}
