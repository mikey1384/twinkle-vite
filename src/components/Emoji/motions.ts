import { css, keyframes } from '@emotion/css';
import type { TwinkleEmoji } from '~/helpers/twinkleEmoji';
import { monsterFace } from './monsterFace';

// How each moving emoji moves: which pictures it uses, when each one shows, and
// how the whole body goes with it. It plays three times, then rests on the
// picture that says the most. Only transform and opacity move, so phones stay cool.
export type MovingEmoji = Extract<TwinkleEmoji, { kind: 'move' | 'moveSquare' | 'moveMonster' }>;
export const MOTION_PLAYS = 3;

interface Moves {
  seconds: number;
  // [from which percent, which picture], in order, starting at 0.
  beats: [number, number][];
  rest: number;
  body: ReturnType<typeof keyframes>;
}

const sway = keyframes`
  0%, 100% { transform: rotate(0); }
  25%, 75% { transform: rotate(-3deg); }
  50% { transform: rotate(3deg); }
`;
const bow = keyframes`
  0%, 28%, 88%, 100% { transform: translateY(0) scaleY(1); }
  40%, 74% { transform: translateY(4%) scaleY(0.95); }
`;
const giggle = keyframes`
  0%, 20%, 40%, 60%, 80%, 100% { transform: translateY(0) rotate(0); }
  10%, 50% { transform: translateY(-6%) rotate(-3deg); }
  30%, 70% { transform: translateY(-6%) rotate(3deg); }
`;
const pop = keyframes`
  0%, 34%, 100% { transform: scale(1); }
  42% { transform: scale(1.12); }
  50%, 88% { transform: scale(1.04); }
`;
const droop = keyframes`
  0%, 100% { transform: translateY(0); }
  30%, 45% { transform: translateY(3%); }
  60%, 72% { transform: translateY(3%) rotate(-2deg); }
  66%, 78% { transform: translateY(3%) rotate(2deg); }
`;
const breathe = keyframes`
  0%, 100% { transform: scale(1); }
  55% { transform: scale(1.03, 0.97); }
  78% { transform: scale(0.98, 1.03); }
`;
const jump = keyframes`
  0%, 22%, 78%, 100% { transform: translateY(0) scale(1); }
  14%, 84% { transform: translateY(0) scale(1.1, 0.86); }
  48% { transform: translateY(-20%) scale(0.96, 1.05); }
`;
const pounce = keyframes`
  0%, 100% { transform: scale(1); }
  30% { transform: scale(0.86) translateY(4%); }
  42%, 80% { transform: scale(1.14); }
`;
const sink = keyframes`
  0%, 20%, 100% { transform: translateX(0); }
  26%, 38% { transform: translateX(-4%); }
  32%, 44% { transform: translateX(4%); }
  60%, 90% { transform: translateX(0) scale(1.06, 0.94); }
`;
const reel = keyframes`
  0%, 100% { transform: rotate(0); }
  20% { transform: rotate(-12deg) translateX(-4%); }
  45% { transform: rotate(11deg) translateX(4%); }
  70% { transform: rotate(-7deg); }
  86% { transform: rotate(4deg); }
`;
const shake = keyframes`
  0%, 24%, 84%, 100% { transform: scale(1); }
  32%, 48%, 64% { transform: scale(1.1) translateX(-3%); }
  40%, 56%, 72% { transform: scale(1.1) translateX(3%); }
`;
const lunge = keyframes`
  0%, 100% { transform: translateX(0) rotate(0); }
  26% { transform: translateX(-10%) rotate(-7deg); }
  40%, 48% { transform: translateX(14%) rotate(9deg) scale(1.1); }
  70% { transform: translateX(0) rotate(0); }
`;
const jolt = keyframes`
  0%, 70%, 100% { transform: translateY(0) scale(1); }
  48%, 62% { transform: translateY(0) scale(1.05, 0.96); }
  78% { transform: translateY(-12%) scale(0.97, 1.05); }
  88% { transform: translateY(0) scale(1.05, 0.95); }
`;

const TRIO: Record<string, Moves> = {
  hi: { seconds: 1.5, beats: [[0, 0], [25, 1], [50, 0], [75, 1]], rest: 0, body: sway },
  thanks: { seconds: 2, beats: [[0, 0], [34, 1], [82, 0]], rest: 0, body: bow },
  haha: { seconds: 1.3, beats: [[0, 0], [20, 1], [80, 0]], rest: 1, body: giggle },
  wow: { seconds: 1.8, beats: [[0, 0], [38, 1]], rest: 1, body: pop },
  sorry: { seconds: 2.2, beats: [[0, 0], [46, 1]], rest: 1, body: droop },
  night: { seconds: 3, beats: [[0, 0], [45, 1]], rest: 1, body: breathe }
};
const SQUARE: Record<string, Moves & { pictures: string[] }> = {
  yay: { pictures: ['hello', 'squish', 'jump'], seconds: 1.1, beats: [[0, 0], [8, 1], [22, 2], [78, 1], [90, 0]], rest: 0, body: jump },
  haha: { pictures: ['king', 'king-grin'], seconds: 1.2, beats: [[0, 0], [15, 1]], rest: 1, body: giggle },
  boo: { pictures: ['phantom', 'phantom-boo'], seconds: 1.8, beats: [[0, 0], [36, 1], [90, 0]], rest: 1, body: pounce },
  ohno: { pictures: ['slimeking', 'slimeking-ouch', 'slimeking-melted'], seconds: 2, beats: [[0, 0], [20, 1], [54, 2]], rest: 2, body: sink },
  dizzy: { pictures: ['crow-dizzy'], seconds: 1.8, beats: [[0, 0]], rest: 0, body: reel },
  roar: { pictures: ['yeti', 'yeti-roar'], seconds: 1.8, beats: [[0, 0], [26, 1], [86, 0]], rest: 1, body: shake }
};
const MONSTER: Record<string, Moves & { pictures: string[] }> = {
  attack: { pictures: ['idle'], seconds: 1.1, beats: [[0, 0]], rest: 0, body: lunge },
  sleep: { pictures: ['sleep'], seconds: 3, beats: [[0, 0]], rest: 0, body: breathe },
  wake: { pictures: ['sleep', 'peek', 'yawn', 'idle'], seconds: 2.6, beats: [[0, 0], [26, 1], [44, 2], [70, 3]], rest: 3, body: jolt }
};

function movesOf(emoji: MovingEmoji) {
  switch (emoji.kind) {
    case 'move': return TRIO[emoji.act];
    case 'moveSquare': return SQUARE[emoji.act];
    case 'moveMonster': return MONSTER[emoji.act];
  }
}

export function motionPictures(emoji: MovingEmoji): string[] {
  switch (emoji.kind) {
    case 'move': return [1, 2].map((frame) => `/img/emoji/moving/${emoji.who}-${emoji.act}-${frame}.webp`);
    case 'moveSquare': return SQUARE[emoji.act].pictures.map((name) => `/img/emoji/red-square/${name}.webp`);
    case 'moveMonster': return MONSTER[emoji.act].pictures.map((pose) => monsterFace(emoji.word, emoji.level, pose));
  }
}

/** The one picture that stands for it where nothing moves. */
export const restPicture = (emoji: MovingEmoji) => motionPictures(emoji)[movesOf(emoji).rest];

const made = new Map<Moves, { body: string; pictures: string[]; rest: number }>();
export function motionStyle(emoji: MovingEmoji) {
  const moves = movesOf(emoji);
  let style = made.get(moves);
  if (!style) {
    const pictures = [...new Set(moves.beats.map(([, picture]) => picture))].sort();
    const play = (name: string, timing: string) => css`
      @media (prefers-reduced-motion: no-preference) {
        animation: ${name} ${moves.seconds}s ${timing} ${MOTION_PLAYS};
      }
    `;
    style = {
      rest: moves.rest,
      body: play(moves.body, 'ease-in-out'),
      pictures: pictures.map((picture) => pictures.length < 2 ? '' : play(keyframes(
        moves.beats.map(([at, shown]) => `${at}% { opacity: ${shown === picture ? 1 : 0}; }`).join(' ')
      ), 'step-end'))
    };
    made.set(moves, style);
  }
  return style;
}

export const motionBodyClass = css`
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: 50% 100%;
  img { position: absolute; inset: 0; margin: 0; width: 100%; height: 100%; object-fit: contain; }
`;
