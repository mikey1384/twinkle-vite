import { BOSSES } from '~/containers/Arena/bosses';
import { cloudFrontURL } from '~/constants/defaultValues';
import { redSquareName } from '~/helpers/redSquareCast';
import { emojiName, type TwinkleEmoji } from '~/helpers/twinkleEmoji';
import { monsterFace } from './monsterFace';
import { restPicture } from './motions';

export const RED_SQUARE_APP_PATH = '/app/2';

// Starman pictures play the game's rainbow. Locked ones and members who ask for
// less motion get a still.
const STARMAN = /(^|-)star/;
const lessMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function emojiSource(emoji: TwinkleEmoji, still = false) {
  switch (emoji.kind) {
    case 'monster': return monsterFace(emoji.word, emoji.level, emoji.pose);
    case 'craft': return monsterFace(emoji.word, emoji.level);
    case 'redsquare': return `/img/emoji/red-square/${emoji.name}${STARMAN.test(emoji.name) && (still || lessMotion()) ? '-still' : ''}.webp`;
    case 'boss': return `/img/emoji/directors/${emoji.examKey}-${emoji.expression}.webp`;
    case 'art': return `${cloudFrontURL}/emoji/${emoji.cardId}-${emoji.key}.webp`;
    case 'move':
    case 'moveSquare':
    case 'moveMonster': return restPicture(emoji);
  }
}

// What a member reads when they tap someone's emoji: what it is, how to get it.
export function describeEmoji(emoji: TwinkleEmoji): { name: string; how: string; to?: string; link?: string } {
  switch (emoji.kind) {
    case 'monster': return {
      name: `${emoji.word} monster`,
      how: `Beat “${emoji.word}” in Word Battle to earn it.`
    };
    case 'redsquare': return {
      name: redSquareName(emoji.name),
      how: 'Earned by beating The Adventure of a Red Square.',
      to: RED_SQUARE_APP_PATH, link: 'Play it'
    };
    case 'boss': return {
      name: BOSSES[emoji.examKey]?.nameEn || 'Exam director',
      how: 'Earned by mastering this director’s exam in the Arena.',
      to: '/arena', link: 'Go to the Arena'
    };
    case 'craft': return {
      name: `${emoji.word} emoji`, how: 'Crafted from an AI card. It belongs to whoever owns the card.',
      to: `/ai-cards/?cardId=${emoji.cardId}`, link: 'See the card'
    };
    case 'art': return {
      name: 'Card emoji', how: 'Crafted from an AI card. It belongs to whoever owns the card.',
      to: `/ai-cards/?cardId=${emoji.cardId}`, link: 'See the card'
    };
    case 'move': return { name: emojiName(emoji), how: 'Everyone can use it.' };
    case 'moveSquare': return {
      name: emojiName(emoji), how: 'Earned by beating The Adventure of a Red Square.',
      to: RED_SQUARE_APP_PATH, link: 'Play it'
    };
    case 'moveMonster': return { name: emojiName(emoji), how: `Beat “${emoji.word}” in Word Battle to earn it.` };
  }
}
