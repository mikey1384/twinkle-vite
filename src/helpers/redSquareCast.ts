// Everyone in The Adventure of a Red Square who has an emoji, with the faces
// the game draws for them. The same file is in twinkle-api helpers/emoji/ and
// twinkle-vite src/helpers/. A code is ":redsquare-<name>:", where the name is
// the character ("king") or the character and a face ("king-rage"). The hero
// has no prefix ("jump"). Each name has a picture in the website's
// public/img/emoji/red-square/. Codes are saved in posts: never rename one.
export const RED_SQUARE_CAST: [group: 'hero' | 'boss' | 'enemy', key: string, name: string, faces: string][] = [
  ['hero', '', 'Red Square', 'hello lookback jump skid squish stretch eyesshut ouch upsidedown helmet helmetjump wings glide fire firejump star starjump'],
  ['boss', 'circle', 'Circle', 'grin ouch spin saw helmet wings fire firegrin blaze blazegrin star stargrin'],
  ['boss', 'king', 'King Cube', 'grin spikes rage dizzy'],
  ['boss', 'hopsalot', 'Sir Hopsalot', 'grin shout ouch dizzy'],
  ['boss', 'pharaoh', 'Pharaoh Scarab', 'rear ouch dizzy'],
  ['boss', 'golem', 'Stone Golem', 'angry stunned'],
  ['boss', 'emperor', 'Emperor Waddle', 'throw slide ouch dizzy'],
  ['boss', 'yeti', 'Blizzard Yeti', 'roar puff roll ouch dizzy'],
  ['boss', 'matron', 'Spider Matron', 'pounce spit dizzy'],
  ['boss', 'phantom', 'Grand Phantom', 'sleepy boo laugh'],
  ['boss', 'crow', 'Crow Captain', 'caw dive ouch dizzy'],
  ['boss', 'roc', 'Storm Roc', 'roar ouch dizzy'],
  ['boss', 'clawdius', 'Captain Clawdius', 'claw whistle ouch flipped'],
  ['boss', 'angler', 'Abyssal Angler', 'bite spin ouch dizzy'],
  ['boss', 'slimeking', 'Magma Slime King', 'grin shout ouch melted'],
  ['boss', 'wyrm', 'Magma Wyrm', 'roar sad ouch dizzy'],
  ['boss', 'warden', 'Mirror Warden', 'grin angry ouch dizzy'],
  ['enemy', 'walker', 'Walker', 'alert'],
  ['enemy', 'hopper', 'Hopper', ''],
  ['enemy', 'roller', 'Roller', ''],
  ['enemy', 'shellback', 'Shellback', 'hiding'],
  ['enemy', 'ghost', 'Ghost', 'shy'],
  ['enemy', 'ember', 'Ember', ''],
  ['enemy', 'crusher', 'Crusher', ''],
  ['enemy', 'scarab', 'Scarab', ''],
  ['enemy', 'needler', 'Needler', ''],
  ['enemy', 'dustdevil', 'Dust Devil', ''],
  ['enemy', 'mummy', 'Mummy', ''],
  ['enemy', 'penguin', 'Penguin', 'slide'],
  ['enemy', 'snowman', 'Snowman', ''],
  ['enemy', 'frostwisp', 'Frostwisp', ''],
  ['enemy', 'spider', 'Spider', ''],
  ['enemy', 'bat', 'Bat', 'asleep'],
  ['enemy', 'gull', 'Gull', 'squawk'],
  ['enemy', 'hummer', 'Hummingbird', ''],
  ['enemy', 'owl', 'Owl', 'flap'],
  ['enemy', 'chick', 'Chick', ''],
  ['enemy', 'blackbird', 'Crow', 'dive'],
  ['enemy', 'puffer', 'Puffer', 'spiky'],
  ['enemy', 'jelly', 'Jelly', ''],
  ['enemy', 'crab', 'Crab', 'guard'],
  ['enemy', 'dartfish', 'Dartfish', ''],
  ['enemy', 'shark', 'Shark', 'leap'],
  ['enemy', 'slime', 'Slime', ''],
  ['enemy', 'spitter', 'Spitter', 'glow'],
  ['enemy', 'ram', 'Ram', ''],
  ['enemy', 'orb', 'Orb', ''],
  ['enemy', 'sentry', 'Sentry', 'glare'],
  ['enemy', 'shade', 'Shade', '']
];

const SPOKEN: Record<string, string> = {
  lookback: 'looking back', eyesshut: 'eyes shut', upsidedown: 'upside down', helmetjump: 'helmet, jumping',
  firejump: 'on fire, jumping', starjump: 'star power, jumping', fire: 'on fire', star: 'star power',
  firegrin: 'on fire, grinning', blaze: 'blazing wings', blazegrin: 'blazing wings, grinning', stargrin: 'star power, grinning'
};
const LIST = RED_SQUARE_CAST.flatMap(([group, key, character, faces]) =>
  [...(key ? [''] : []), ...faces.split(' ').filter(Boolean)].map((face) =>
    [[key, face].filter(Boolean).join('-'), { group, character, label: face && face !== 'hello' ? `${character}, ${SPOKEN[face] || face}` : character }] as const));

/** Every Red Square emoji by its name, in the order the keyboard shows them. */
export const RED_SQUARE_EMOJI = new Map(LIST);
export const redSquareName = (name: string) => RED_SQUARE_EMOJI.get(name)?.label || 'Red Square';
