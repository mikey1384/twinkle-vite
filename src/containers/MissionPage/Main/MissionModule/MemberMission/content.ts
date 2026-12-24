// What each chapter says and shows. The server owns the order and the checks
// (twinkle-api helpers/missions).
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
    intro: 'Three signs are hidden here. Find them all, then press them in order.',
    label: 'A sleepy arrow in a hedge maze. It wakes up when you find the three signs.'
  },
  type: {
    art: print,
    intro: 'The press prints only perfect pages. Type exactly what you see.',
    label: 'A sleepy printing press. It prints when your page is perfect.'
  },
  copy: {
    art: forest,
    intro: 'The book is asleep. Paste its magic word, then open the gate with a link.',
    label: 'A sleeping book in a forest. It wakes up when you paste the magic word.'
  },
  picture: {
    art: photo,
    intro: 'The stars shine for only 4 seconds. Take a screenshot before they go.',
    label: 'A sleepy camera on a hill. It wakes up when you find the right stars.'
  },
  safe: {
    art: gate,
    intro: 'The guard opens the gate for people who know how to stay safe.',
    label: 'A worried guard at a castle gate. The guard cheers up when you answer safely.'
  },
  final: {
    art: finale,
    intro: 'One last puzzle. You will need everything you learned.',
    label: 'A sleeping gold cup. It wakes up when you solve the last puzzle.'
  }
};

export const EXPLORE_CHAPTERS: Record<string, { art: string; intro: string; opens: string; trying?: string }> = {
  companions: {
    art: companions,
    intro: 'Zero and Ciel can help with homework, ideas or a bad day. Ask one of them something you really want to know.',
    opens: 'Chat with Zero and Ciel'
  },
  learning: {
    art: xp,
    intro: 'XP is how you grow here. Find a word, then beat a level.',
    opens: 'Word Master, Grammarbles and daily goals'
  },
  posting: {
    art: voice,
    intro: 'Read what someone made and tell them what you think. Then start a talk of your own.',
    opens: 'Posting, comments and recommendations'
  },
  cards: {
    art: monster,
    intro: 'Some words hide a monster. Answer its questions to win the battle.',
    opens: 'Word Battle, AI Cards and trading',
    trying: 'Word Battle'
  },
  people: {
    art: people,
    intro: 'Twinkle is full of people. Four quick questions, so you know what to do when you meet them.',
    opens: 'Chat with members and groups'
  },
  challenges: {
    art: boss,
    intro: 'Two bosses are waiting. You don’t need a perfect score. You need to finish.',
    opens: 'Math Lab and the Arena'
  },
  lumine: {
    art: maker,
    intro: 'Tell Lumine about a game you wish existed. It makes the first version. Then you make it better.',
    opens: 'Lumine Studio'
  }
};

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
