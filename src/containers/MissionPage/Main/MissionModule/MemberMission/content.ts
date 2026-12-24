// What each chapter says and shows. The server owns the order and the checks
// (twinkle-api helpers/missions).
import { returnMissionThumb } from '~/constants/defaultValues';
import maze from '~/assets/missions/bg-maze.webp';
import print from '~/assets/missions/bg-print.webp';
import forest from '~/assets/missions/bg-forest.webp';
import photo from '~/assets/missions/bg-photo.webp';
import gate from '~/assets/missions/bg-gate.webp';
import finale from '~/assets/missions/bg-finale.webp';
import companions from '~/assets/missions/ch-companions.webp';
import xp from '~/assets/missions/ch-xp.webp';
import voice from '~/assets/missions/ch-voice.webp';
import monster from '~/assets/missions/ch-monster.webp';
import people from '~/assets/missions/ch-people.webp';
import boss from '~/assets/missions/ch-boss.webp';
import maker from '~/assets/missions/ch-maker.webp';

export const BASICS_PAGES: Record<string, { art: string; intro: string; label: string }> = {
  move: {
    art: maze,
    intro: 'Three signs are hidden in the green box. Find them all, then press them in order.',
    label: 'A sleepy arrow in a hedge maze. It wakes up when you find the three signs.'
  },
  type: {
    art: print,
    intro: 'Type exactly what you see. One perfect page wakes the printing press.',
    label: 'A sleepy printing press. It prints when your page is perfect.'
  },
  copy: {
    art: forest,
    intro: 'Paste the magic word to wake a sleeping book. Then open the gate with a link.',
    label: 'A sleeping book in a forest. It wakes up when you paste the magic word.'
  },
  picture: {
    art: photo,
    intro: 'The stars shine for only 4 seconds. Take a screenshot before they go.',
    label: 'A sleepy camera on a hill. It wakes up when you find the right stars.'
  },
  safe: {
    art: gate,
    intro: 'Show the guard you know how to stay safe, and the gate opens.',
    label: 'A worried guard at a castle gate. The guard cheers up when you answer safely.'
  },
  final: {
    art: finale,
    intro: 'One last puzzle. You will need everything you learned.',
    label: 'A sleeping gold cup. It wakes up when you solve the last puzzle.'
  }
};

// Explore's words come from the server; only the pictures live here. A chapter
// newer than this website shows the mission's own picture.
const EXPLORE_ART: Record<string, string> = {
  companions,
  learning: xp,
  posting: voice,
  cards: monster,
  people,
  challenges: boss,
  lumine: maker
};
export const exploreArt = (key: string) => EXPLORE_ART[key] || returnMissionThumb('explore');

export const LUMINE_STEPS: Record<string, { intro: string; ask?: string }> = {
  plan: {
    intro: 'Pick one app. You will stay with it to the end. A feeling or half an idea is enough to start.',
    ask: 'What is it, who is it for, and how should it feel?'
  },
  taste: {
    intro: 'Play it. Something will feel off. Tell Lumine in your own words, and keep going until it feels right.',
    ask: 'What felt off, and what did you do about it?'
  },
  bug: {
    intro: 'Try to break your own app. Press everything. Do the silly thing. Then get what you find fixed.',
    ask: 'What was the bug, and how did you make it happen?'
  },
  power: {
    intro: 'Choose one power and do it properly. One great thing beats five half-finished ones.'
  },
  play: {
    intro: 'Put it in front of someone. Watch what they do, not only what they say.'
  },
  ship: {
    intro: 'You decide which feedback to use and which to leave. Then publish version 2.',
    ask: 'What did you change, and what did you choose not to change?'
  }
};
