// A picked card color or quality, as words on a white button. The cards' own
// colors are too light to read there, so each has a darker ink; anything else
// (an unknown value from a link) reads as plain text.
const INKS: Record<string, string> = {
  blue: '#1e5eb3',
  pink: '#c2257a',
  orange: '#b85d00',
  magenta: '#a3127f',
  gold: '#8a6100',
  black: '#1e293b',
  superior: '#15803d',
  rare: '#7920cb',
  elite: '#c2410c',
  legendary: '#8a6100'
};

export function aiCardFilterInk(value: string) {
  return Object.hasOwn(INKS, value) ? INKS[value] : '#475569';
}
