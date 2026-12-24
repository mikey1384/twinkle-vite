// Pixel characters and signs for Computer Basics, drawn in code. One letter is
// one pixel (see PALETTE); a space is clear.
export const PALETTE: Record<string, string> = {
  k: '#0b0a1f',
  w: '#ffffff',
  r: '#f43736',
  d: '#8e2440',
  o: '#ff9a3c',
  y: '#ffe12a',
  g: '#c9861f',
  p: '#ff9c8a',
  c: '#43ebd8',
  b: '#2f7bff',
  n: '#1d3f8f',
  l: '#61e265',
  m: '#2c9a4a',
  s: '#c9d3e6',
  t: '#7d89a8',
  v: '#9a6bff'
};

export const SIGNS: Record<string, string[]> = {
  star: ['   yy   ', '   yy   ', 'yyyyyyyy', ' yyyyyy ', '  yyyy  ', ' yyyyyy ', ' yy  yy ', 'yy    yy'],
  moon: ['  yyyy  ', ' yyy    ', 'yyy     ', 'yyy     ', 'yyy     ', 'yyy     ', ' yyy    ', '  yyyy  '],
  leaf: ['      ll', '   lllll', '  lllmll', ' lllmlll', ' llmllll', ' lmllll ', ' mllll  ', 'm       '],
  key: [' ooo    ', 'o   o   ', 'o   oooo', 'o   oooo', ' ooo o o', '     o o', '        ', '        '],
  bell: ['   yy   ', '  yyyy  ', '  yyyy  ', '  yyyy  ', ' yyyyyy ', 'yyyyyyyy', '        ', '   rr   '],
  fish: ['        ', '  ccc  c', ' ccccccc', 'cwkccccc', 'ccccccc ', ' cccccc ', '  ccc  c', '        ']
};

// not a sign, so it is never one of the answers
export const ARROW = ['  oooo  ', '  oyyo  ', '  oyyo  ', 'oooyyooo', 'oyyyyyyo', ' oyyyyo ', '  oyyo  ', '   oo   '];

// a = asleep or worried, b = awake and happy
export interface PixelBuddy {
  title: string;
  a: string[];
  b: string[];
}

// a little arrow cursor with legs
const cursor = (eye: string, mouth: string) => [
  ' kk             ',
  ' kwk            ',
  ' kwwk           ',
  ' kwwwk          ',
  ' kwwwwk         ',
  ' kwwwwwk        ',
  ' kwwwwwwk       ',
  ` kw${eye}ww${eye}wwk      `,
  ` kw${eye}ww${eye}wwwk     `,
  ' kpwwwwpwwwk    ',
  ` kww${mouth}wwwwwk    `,
  ' kwwwwwwkkkkk   ',
  ' kwwwkwwk       ',
  ' kwwk kwwk      ',
  ' krrk krrk      ',
  '  kk   kk       '
];

const press = (eye: string, mouth: string, paper: string) => [
  `    ${paper}${paper}${paper}${paper}${paper}${paper}${paper}${paper}    `,
  `    ${paper}${paper}${paper}${paper}${paper}${paper}${paper}${paper}    `,
  '  kkkkkkkkkkkk  ',
  ' kbbbbbbbbbbbbk ',
  ' kbkkkkkkkkkkbk ',
  ` kbkwwwwwwwwkbk `,
  ` kbkw${eye}wwww${eye}wkbk `,
  ` kbkw${eye}wwww${eye}wkbk `,
  ` kbkpw${mouth}wpkbk `,
  ' kbkkkkkkkkkkbk ',
  ' knnnnnnnnnnnnk ',
  ' knynrnlnynrnnk ',
  ' knnnnnnnnnnnnk ',
  '  kkkkkkkkkkkk  ',
  '   kk      kk   ',
  '   kk      kk   '
];

const camera = (eye: string, mouth: string, flash: string) => [
  `          ${flash}${flash}${flash}   `,
  '   kkkk   kkk   ',
  '  kddddkkkkkkk  ',
  ' krrrrrrrrrrrrk ',
  ' krrrkkkkkkrrrk ',
  ' krrksssssskrrk ',
  ` krks${eye}ssss${eye}skrk `,
  ` krks${eye}ssss${eye}skrk `,
  ' krkpssssssspkrk',
  ` krks${mouth}skrk `,
  ' krrksssssskrrk ',
  ' krrrkkkkkkrrrk ',
  ' kddddddddddddk ',
  '  kkkkkkkkkkkk  ',
  '   kk      kk   ',
  '   kk      kk   '
];

const guard = (eye: string, mouth: string, plume: string) => [
  `      ${plume}${plume}${plume}${plume}      `,
  `     ${plume}${plume}${plume}${plume}       `,
  '    kkkkkkkk    ',
  '   kssssssssk   ',
  '  kssssssssssk  ',
  '  kskkkkkkkksk  ',
  `  kskw${eye}ww${eye}wksk  `,
  `  kskw${eye}ww${eye}wksk  `,
  `  kskp${mouth}pksk  `,
  '  kssssssssssk  ',
  ' kkkttttttttkkk ',
  'kyyykssssssksstk',
  'kyryykssssktsstk',
  'kyyyykssssk ktk ',
  ' kyyk kkkk   k  ',
  '  kk  kk kk     '
];

const cup = (eye: string, mouth: string, gem: string) => [
  '   kkkkkkkkkk   ',
  '  kyyyyyyyyyyk  ',
  'kkkyyyyyyyyyykkk',
  'kykyyyyyyyyyykyk',
  `kyky${eye}yyyyyy${eye}ykyk`,
  `kyky${eye}yyyyyy${eye}ykyk`,
  `kykpyy${mouth}yypkyk`,
  ' kkkyyyyyyyykkk ',
  '   kyyyyyyyyk   ',
  '    kyyyyyyk    ',
  `     ky${gem}${gem}yk      `,
  '      kyyk      ',
  '      kggk      ',
  '    kkggggkk    ',
  '   kggggggggk   ',
  '   kkkkkkkkkk   '
];

export const BUDDIES: Record<string, PixelBuddy> = {
  move: { title: 'LET’S GO!', a: cursor('t', 'tt'), b: cursor('k', 'rr') },
  type: { title: 'PRINTED!', a: press('t', 'tttt', ' '), b: press('k', 'krrk', 'w') },
  picture: { title: 'GOT IT!', a: camera('t', 'stttts', ' '), b: camera('k', 'skrrks', 'y') },
  safe: { title: 'SAFE!', a: guard('t', 'wttw', 'd'), b: guard('k', 'krrk', 'r') },
  final: { title: 'YOU DID IT!', a: cup('t', 'tt', 't'), b: cup('k', 'rr', 'r') }
};
