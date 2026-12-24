// The Word Battle story from Twinkle World Issue 01, pages 14 to 17. Battle
// facts were checked against the game: see
// projects/twinkle-world/word-battle-review/README.md. The monster maker runs
// the game's own generator, so a word looks here exactly as it does in battle.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { art, esc, json, paragraphs, picture } from './page.mjs';

const { buildSync } = createRequire(
  createRequire(import.meta.url).resolve('vite')
)('esbuild');

const shot = { name: 'word-battle-fight', small: 800, large: 1600, width: 1722, height: 1332 };
const cards = [
  ['mallow', 82705],
  ['aero', 82712],
  ['cats', 82828],
  ['starburst', 83256]
];

const monsterCode = buildSync({
  stdin: {
    contents: "export { generateMonster, toRGBA } from './generator'; export { SIZE } from './kit';",
    resolveDir: fileURLToPath(
      new URL('../../src/components/WordMonster', import.meta.url)
    )
  },
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  globalName: 'WordMonster'
}).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

function maker(m) {
  return `<div class="maker" data-maker='${esc(json(m.live))}'>
<div class="stage"><img src="${art}mallow.webp" width="640" height="640" alt="${esc(m.alt)}" data-still /><canvas width="64" height="64" role="img" data-monster hidden></canvas></div>
<div class="controls">
<label for="monster-word" data-needs-script hidden>${esc(m.label)}</label>
<input id="monster-word" type="text" value="mallow" maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false" lang="en" data-word data-needs-script hidden />
<div class="levels" role="group" aria-label="${esc(m.levels)}" data-needs-script hidden>${[1, 2, 3, 4, 5]
    .map((n) => `<button type="button" data-level="${n}" aria-pressed="${n === 4}">Lv. ${n}</button>`)
    .join('')}</div>
<ul data-traits aria-live="polite">${m.traits.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>
</div>
</div>`;
}

function battle(b) {
  const turns = b.turns.map(
    (turn, i) => `<li data-turn="${i}">
<p class="move">${esc(turn.move)}</p>
<p class="ask">${esc(turn.ask)}</p>
<div class="choices">${turn.choices
      .map(
        (choice, n) =>
          `<button type="button" data-choice${n === turn.right ? ' data-right' : ''}>${esc(choice)}</button>`
      )
      .join('')}</div>
<details><summary>${esc(b.answerLabel)}</summary><p>${esc(`${turn.choices[turn.right]}. ${turn.after}`)}</p></details>
</li>`
  );
  return `<div class="fight" data-fight='${esc(
    json({
      hits: b.turns.map((turn) => turn.hit),
      after: b.turns.map((turn) => turn.after),
      wrong: b.wrong,
      next: b.next,
      won: b.won
    })
  )}'>
<div class="foe"><img src="${art}mallow.webp" width="640" height="640" alt="" data-foe /><div><b>MALLOW</b> <span>Lv. 4</span><div class="hp" role="img" aria-label="HP 9 / 9" data-hp>${'<i></i>'.repeat(9)}</div></div></div>
<ol>${turns.join('\n')}</ol>
<p class="result" role="status" data-result></p>
<button type="button" class="next" data-next hidden>${esc(b.next)}</button>
</div>`;
}

function sections(t, playLink) {
  return `<section class="column">
<h2>${esc(t.maker.heading)}</h2>
<p>${esc(t.maker.intro)}</p>
${maker(t.maker)}
<p class="note">${esc(t.maker.after)}</p>
</section>
<section class="column">
<h2>${esc(t.battle.heading)}</h2>
<p>${esc(t.battle.intro)}</p>
${battle(t.battle)}
</section>
<section class="column">
<h2>${esc(t.game.heading)}</h2>
${paragraphs(t.game.before)}
<figure>${picture(shot, t.game.shotAlt, 'sizes="(max-width: 800px) 92vw, 760px" loading="lazy"')}</figure>
<p>${esc(t.game.after)}</p>
</section>
<section class="column">
<h2>${esc(t.cards.heading)}</h2>
<p>${esc(t.cards.text)}</p>
<div class="cards">${cards
    .map(
      ([name, id]) =>
        `<a href="/ai-cards/?cardId=${id}"><img src="${art}card-${name}.webp" width="480" height="706" alt="${esc(t.cards.alt.replace('{word}', name.toUpperCase()))}" loading="lazy" /></a>`
    )
    .join('')}</div>
</section>
<section class="column">
<h2>${esc(t.start.heading)}</h2>
<ol class="route">
${t.start.steps.map((step) => `<li>${esc(step)}</li>`).join('\n')}
</ol>
${playLink}
</section>`;
}

const css = `
.hero img{object-position:80% 50%}
.maker{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1.5rem;align-items:center;padding:1.25rem;border-radius:18px;background:var(--deep)}
.stage{aspect-ratio:1;display:grid;place-items:center;border-radius:14px;background:#3c2d63 linear-gradient(#5b4a3e,#5b4a3e) bottom/100% 24% no-repeat}
.stage img,.stage canvas{width:92%;height:auto;image-rendering:pixelated}
.maker [hidden]{display:none!important}
.maker label{display:block;margin-bottom:.4rem;font-weight:700}
.maker input{width:100%;min-height:56px;padding:.4rem 1rem;border:3px solid var(--aqua);border-radius:12px;background:#fff;color:var(--ink);font:700 1.4rem/1.2 Ubuntu,Arial,sans-serif}
.levels{display:grid;grid-template-columns:repeat(5,1fr);gap:.35rem;margin:.75rem 0}
.levels button{min-height:44px;padding:0;border:0;border-radius:10px;background:#1b3560;color:#fff;font:700 .95rem/1 var(--body);cursor:pointer}
.levels button[aria-pressed=true]{background:var(--yellow);color:var(--ink)}
.maker ul{margin:1rem 0 0;padding-left:1.2rem;min-height:8.5em}
.note{margin-top:1.1rem}
.fight{padding:1.25rem;border-radius:18px;background:var(--deep)}
.foe{display:flex;align-items:center;gap:1rem}
.foe img{width:132px;height:132px;image-rendering:pixelated}
.foe b{font:400 1.6rem/1 var(--display)}
.foe span{color:var(--yellow);font-weight:700}
.hp{display:flex;gap:4px;margin-top:.6rem}
.hp i{width:clamp(12px,3vw,24px);height:16px;background:#7cf59b}
.hp i.gone{background:#2a3a5c}
.foe img.hit{animation:hit .35s steps(4)}
.foe img.beaten{filter:grayscale(1);opacity:.45}
@keyframes hit{25%{transform:translateX(-10px)}50%{transform:translateX(9px)}75%{transform:translateX(-5px)}}
.fight ol{list-style:none;margin:1rem 0 0;padding:0}
.fight li+li{margin-top:1.75rem}
.fight.live li{margin:0}
.fight.live li:not(.now),.fight.live details{display:none}
.move{margin:0;color:var(--yellow);font:400 1.35rem/1.3 var(--display)}
.ask{margin:.25rem 0 .9rem;font-size:1.2rem;font-weight:700}
.choices{display:grid;gap:.6rem}
.choices button{min-height:54px;padding:.6rem 1rem;border:2px solid #3c6ba5;border-radius:12px;background:#12305c;color:#fff;font:700 1.1rem/1.3 var(--body);text-align:left;cursor:pointer}
.choices button:hover:enabled{border-color:var(--aqua)}
.choices button.right{border-color:#7cf59b;background:#14573a}
.choices button.miss{border-color:#ff8577;opacity:.6}
.choices button:disabled{cursor:default;color:#fff}
.result{min-height:3.4em;margin:1rem 0 .75rem;font-weight:700}
.next{min-height:52px;padding:.4rem 1.5rem;border:0;border-radius:12px;background:var(--aqua);color:var(--ink);font:400 1.2rem/1.2 var(--display);cursor:pointer}
.next[hidden]{display:none}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:.75rem}
.cards a{display:block;border-radius:12px}
.cards img{display:block;width:100%}
@media (max-width:640px){.maker{grid-template-columns:minmax(0,1fr);gap:1rem}.stage{width:min(100%,280px);margin-inline:auto}.maker ul{min-height:0}.foe img{width:104px;height:104px}.cards{grid-template-columns:repeat(2,1fr)}}
@media (prefers-reduced-motion:reduce){.foe img.hit{animation:none}}
`;

const script = `
${monsterCode}
document.querySelectorAll('[data-maker]').forEach(function (maker) {
  var text = JSON.parse(maker.dataset.maker);
  var find = function (name) { return maker.querySelector('[data-' + name + ']'); };
  var input = find('word');
  var canvas = find('monster');
  var list = find('traits');
  var levels = maker.querySelectorAll('[data-level]');
  var level = 4;
  function fill(line, values) {
    return line.replace(/{(\\w+)}/g, function (_, key) { return values[key]; });
  }
  function draw() {
    var word = input.value.trim();
    var clean = word.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase();
    list.textContent = '';
    var lines = [text.letters];
    if (clean) {
      var monster = WordMonster.generateMonster(word, level);
      var size = WordMonster.SIZE;
      canvas.width = canvas.height = size;
      canvas.getContext('2d').putImageData(
        new ImageData(new Uint8ClampedArray(WordMonster.toRGBA(monster.frames.idle[0], monster.palette)), size, size), 0, 0);
      canvas.setAttribute('aria-label', fill(text.alt, { word: word }));
      var vowels = clean.replace(/[^aeiou]/g, '').length;
      var twin = word.toLowerCase().match(/([a-z])\\1/);
      lines = [
        fill(vowels ? (vowels === 1 ? text.eye : vowels > 5 ? text.manyEyes : text.eyes) : text.asleep, { n: vowels }),
        fill(text.color, { letter: (clean[1] || clean[0]).toUpperCase() })
      ];
      if (twin) lines.push(fill(/[aeiou]/.test(twin[1]) ? text.feathers : text.bat, { letters: (twin[1] + twin[1]).toUpperCase() }));
      lines.push(text.levels[level - 1]);
    }
    lines.forEach(function (line) {
      var item = document.createElement('li');
      item.textContent = line;
      list.appendChild(item);
    });
  }
  levels.forEach(function (button) {
    button.addEventListener('click', function () {
      level = Number(button.dataset.level);
      levels.forEach(function (other) { other.setAttribute('aria-pressed', String(other === button)); });
      draw();
    });
  });
  input.addEventListener('input', draw);
  maker.querySelectorAll('[data-needs-script]').forEach(function (part) { part.hidden = false; });
  draw();
  canvas.hidden = false;
  find('still').hidden = true;
});
document.querySelectorAll('[data-fight]').forEach(function (fight) {
  var text = JSON.parse(fight.dataset.fight);
  var turns = fight.querySelectorAll('[data-turn]');
  var hp = fight.querySelector('[data-hp]');
  var foe = fight.querySelector('[data-foe]');
  var result = fight.querySelector('[data-result]');
  var next = fight.querySelector('[data-next]');
  var left = 9;
  var turn = 0;
  function show() {
    turns.forEach(function (item, i) { item.classList.toggle('now', i === turn); });
  }
  turns.forEach(function (item, i) {
    var choices = item.querySelectorAll('[data-choice]');
    choices.forEach(function (choice) {
      choice.addEventListener('click', function () {
        if (!('right' in choice.dataset)) {
          choice.classList.add('miss');
          choice.disabled = true;
          result.textContent = text.wrong;
          item.querySelector('[data-choice]:enabled').focus();
          return;
        }
        choice.classList.add('right');
        choices.forEach(function (other) { other.disabled = true; });
        left = Math.max(0, left - text.hits[i]);
        hp.setAttribute('aria-label', 'HP ' + left + ' / 9');
        hp.querySelectorAll('i').forEach(function (bar, n) { bar.classList.toggle('gone', n >= left); });
        foe.classList.remove('hit');
        void foe.offsetWidth;
        foe.classList.add(left ? 'hit' : 'beaten');
        result.textContent = text.after[i] + (left ? '' : ' ' + text.won);
        if (left) { next.hidden = false; next.focus(); }
      });
    });
  });
  next.addEventListener('click', function () {
    turn += 1;
    next.hidden = true;
    result.textContent = '';
    show();
    turns[turn].querySelector('[data-choice]').focus();
  });
  fight.classList.add('live');
  show();
});
`;

export default {
  sections,
  css,
  script,
  issue: 1,
  slug: 'word-battle',
  page: 14,
  play: '/chat/vocabulary?tour=word-battle',
  published: '2026-12-24',
  modified: '2026-12-24',
  hero: { name: 'word-battle-hero', small: 1000, large: 2000, width: 2172, height: 724 },
  share: 'word-battle-share.jpg',
  en: {
    title: 'Word Battle: a vocabulary game where every English word is a monster',
    description:
      'Type any English word and see the monster hiding in its letters. Then beat one by knowing what it means. Try both right on this page.',
    heroAlt:
      'Golden light pours out of a giant open book in a pixel art forest and wakes Mallow, a red monster with bat wings, on a mossy stone.',
    kicker: 'Word Battle',
    heading: 'Every word is a monster',
    deck: 'Look up an English word on Twinkle and it might wake up. The way to beat it is to know what it means.',
    play: 'Play Word Battle',
    maker: {
      heading: 'Type a word. Meet its monster.',
      intro:
        'The letters decide how it looks. Try your name, your favorite food or the longest word you know.',
      label: 'Your word',
      levels: 'Monster level',
      alt: 'The mallow monster: red, with two eyes and bat wings',
      traits: [
        '2 vowels, so 2 eyes',
        'The second letter, A, picks its color',
        'LL gives it bat wings',
        'Level 4 adds spikes and a glow'
      ],
      live: {
        letters: 'Type a word in English letters.',
        alt: 'The {word} monster',
        asleep: 'No A, E, I, O or U, so it sleeps',
        eye: '1 vowel, so 1 big eye',
        eyes: '{n} vowels, so {n} eyes',
        manyEyes: '{n} vowels! It stops at 5 eyes',
        color: 'The second letter, {letter}, picks its color',
        bat: '{letters} gives it bat wings',
        feathers: '{letters} gives it feather wings',
        levels: [
          'Level 1 is the gentlest',
          'Level 2 adds a pair of spikes',
          'Level 3 adds more spikes and deeper colors',
          'Level 4 adds big spikes and a glow',
          'Level 5 is a boss, with a crown and flames'
        ]
      },
      after:
        'The game draws its monsters by the same rules, from a word’s basic form, so “running” wakes up RUN. Harder words have higher levels. Here you can try all five.'
    },
    battle: {
      heading: 'Now beat one',
      intro: 'Mallow has 9 HP. You have three turns.',
      answerLabel: 'Show the answer',
      wrong: 'Not that one. Have another look.',
      next: 'Next turn',
      won: 'You beat Mallow!',
      turns: [
        {
          move: 'FIGHT',
          ask: 'What is a mallow?',
          choices: ['a fluffy bird', 'a flowering plant', 'a soft pillow'],
          right: 1,
          hit: 3,
          after: 'Hit! A mallow is a plant with pink, purple or white flowers.'
        },
        {
          move: 'Mallow is charging PHANTOM ACCENT!',
          ask: 'Stop it with another word: “A big gray ____ floated across the sky.”',
          choices: ['cloud', 'crowd', 'clown'],
          right: 0,
          hit: 3,
          after: 'COUNTER BREAK! You stopped the attack and hit back.'
        },
        {
          move: 'SPELL SLOT',
          ask: '“Pink ____ was blooming beside the marsh.”',
          choices: ['mellow', 'marrow', 'mallow'],
          right: 2,
          hit: 4,
          after:
            'Marshmallows are named after this plant. They were once made with the root of the marsh mallow.'
        }
      ]
    },
    game: {
      heading: 'In the real game, it fights back',
      before: [
        'You attack with questions about the monster’s word: what it means, where it fits in a sentence, which claims about it are true. Then the monster attacks you with other words you have met before.'
      ],
      shotAlt:
        'A Word Battle in pixel art. Mallow, level 4, stands in a night forest with 9 HP. The text box says: A wild MALLOW appears!',
      after:
        'If you lose, you still get to see the meaning, and the monster runs off to your Den. After 24 hours you can hunt it again. That is a good reason to remember the word.'
    },
    cards: {
      heading: 'Put your monster on a card',
      text: 'Winning a new battle earns materials for the Forge. Collect enough and you can make a Black AI Card starring a monster you beat. These four are real cards on Twinkle.',
      alt: '{word} card with its word monster'
    },
    start: {
      heading: 'Wake your first word',
      steps: [
        'Make a free Twinkle account.',
        'Pick Zero or Ciel as your guide, then type an English word where they point.',
        'If a monster is guarding it, tap Wake it! or Battle!'
      ]
    },
    parents: {
      heading: 'For parents',
      items: [
        [
          'What does my child practice?',
          'What a word means and how to use it in a sentence. Words from earlier battles come back as the monster’s attacks, so your child reviews them without a word list.'
        ],
        [
          'How hard is it?',
          'Words come in five levels, from everyday words like “cats” to ones many adults have to look up.'
        ],
        ['What does it cost?', 'Word Battle is free.'],
        [
          'What do we need?',
          'A web browser and a Twinkle account. If your child is under 14, a parent approves the account by email.'
        ],
        ['Is there a daily limit?', 'Yes. There are up to 30 battles a day.']
      ]
    },
    issueLink: 'See this story in Twinkle World, Issue 01'
  },
  ko: {
    title: '워드 배틀(Word Battle): 단어 뜻을 알아야 이기는 영어 단어 게임',
    description:
      '영어 단어를 입력하면 그 단어의 몬스터가 나타납니다. 뜻을 알면 이길 수 있습니다. 몬스터 만들기와 배틀을 이 페이지에서 바로 해 볼 수 있습니다.',
    heroAlt:
      '도트 그림으로 그린 숲속에서 커다란 책이 금빛을 뿜고, 박쥐 날개가 달린 빨간 몬스터 MALLOW가 이끼 낀 돌 위에서 깨어나는 그림',
    kicker: '워드 배틀 Word Battle',
    heading: '영어 단어가 몬스터로 깨어납니다',
    deck: '트윈클에서 영어 단어를 찾으면 몬스터가 깨어나기도 합니다. 이기는 방법은 하나, 그 단어의 뜻을 아는 것입니다.',
    play: '워드 배틀 시작하기',
    maker: {
      heading: '단어를 입력하면 몬스터가 나타납니다',
      intro:
        '몬스터의 생김새는 글자가 정합니다. 영어 이름이나 좋아하는 음식, 알고 있는 가장 긴 단어를 넣어 보세요.',
      label: '영어 단어',
      levels: '몬스터 레벨',
      alt: 'mallow 몬스터. 빨간 몸에 눈이 두 개 있고 박쥐 날개가 달려 있다.',
      traits: [
        '모음이 2개라서 눈도 2개',
        '몸 색깔은 두 번째 글자(A)가 정합니다',
        'LL 덕분에 박쥐 날개',
        '레벨 4는 큰 가시가 돋고 몸이 빛납니다'
      ],
      live: {
        letters: '영어 알파벳으로 입력해 보세요.',
        alt: '{word} 몬스터',
        asleep: 'A, E, I, O, U가 없어서 잠들어 있습니다',
        eye: '모음이 1개라서 커다란 눈 1개',
        eyes: '모음이 {n}개라서 눈도 {n}개',
        manyEyes: '모음이 {n}개! 눈은 5개까지만 생깁니다',
        color: '몸 색깔은 두 번째 글자({letter})가 정합니다',
        bat: '{letters} 덕분에 박쥐 날개',
        feathers: '{letters} 덕분에 깃털 날개',
        levels: [
          '레벨 1은 가장 순합니다',
          '레벨 2는 가시가 한 쌍 돋습니다',
          '레벨 3은 가시가 늘고 색이 짙어집니다',
          '레벨 4는 큰 가시가 돋고 몸이 빛납니다',
          '레벨 5는 왕관을 쓰고 불꽃을 두른 보스입니다'
        ]
      },
      after:
        '게임에서도 같은 규칙으로 그려집니다. running처럼 모양이 바뀐 단어는 기본형인 RUN으로 나타납니다. 어려운 단어일수록 레벨이 높은데, 여기서는 다섯 레벨을 모두 볼 수 있습니다.'
    },
    battle: {
      heading: '이제 직접 이겨 보세요',
      intro: 'MALLOW의 HP는 9입니다. 기회는 세 턴입니다.',
      answerLabel: '정답 보기',
      wrong: '아쉽습니다. 다시 한번 골라 보세요.',
      next: '다음 턴',
      won: 'MALLOW를 이겼습니다!',
      turns: [
        {
          move: 'FIGHT',
          ask: 'mallow는 무엇일까요?',
          choices: ['a fluffy bird', 'a flowering plant', 'a soft pillow'],
          right: 1,
          hit: 3,
          after:
            '명중! mallow는 분홍색, 보라색, 흰색 꽃이 피는 식물입니다. 우리말로는 아욱과 식물을 가리킵니다.'
        },
        {
          move: 'MALLOW가 PHANTOM ACCENT를 준비합니다!',
          ask: '다른 단어로 막아 보세요. “A big gray ____ floated across the sky.”',
          choices: ['cloud', 'crowd', 'clown'],
          right: 0,
          hit: 3,
          after: 'COUNTER BREAK! 커다란 회색 구름이 떠갔다는 뜻입니다. 공격을 막고 반격했습니다.'
        },
        {
          move: 'SPELL SLOT',
          ask: '“Pink ____ was blooming beside the marsh.”',
          choices: ['mellow', 'marrow', 'mallow'],
          right: 2,
          hit: 4,
          after:
            '마시멜로(marshmallow)는 이 식물에서 온 이름입니다. 옛날에는 marsh mallow의 뿌리로 만들었습니다.'
        }
      ]
    },
    game: {
      heading: '진짜 배틀에서는 몬스터도 공격합니다',
      before: [
        '내 차례에는 몬스터의 단어로 공격합니다. 뜻을 고르고, 문장의 빈칸을 채우고, 맞는 설명을 가려냅니다. 몬스터 차례에는 예전에 만난 다른 단어가 문제로 나옵니다.'
      ],
      shotAlt:
        '도트 그림으로 된 워드 배틀 화면. 밤 숲에 레벨 4 MALLOW가 HP 9로 서 있고, 아래에 “A wild MALLOW appears!”라고 적혀 있다.',
      after:
        '져도 단어의 뜻은 볼 수 있습니다. 달아난 몬스터는 Den에서 기다리고, 24시간이 지나면 다시 도전할 수 있습니다. 그때까지 단어를 기억해 두면 됩니다.'
    },
    cards: {
      heading: '이긴 몬스터를 카드로 만듭니다',
      text: '새로운 배틀에서 이기면 카드 재료를 얻습니다. 재료를 모으면 내가 이긴 몬스터가 주인공인 블랙 AI 카드를 만들 수 있습니다. 아래 네 장은 트윈클에 실제로 있는 카드입니다.',
      alt: '{word} 단어 몬스터가 그려진 카드'
    },
    start: {
      heading: '첫 단어를 깨우는 방법',
      steps: [
        '트윈클 계정을 무료로 만듭니다.',
        '안내해 줄 캐릭터(Zero 또는 Ciel)를 고르고, 알려 주는 곳에 영어 단어를 입력합니다.',
        '몬스터가 단어를 지키고 있으면 Wake it!이나 Battle!을 누릅니다.'
      ]
    },
    parents: {
      heading: '학부모님께',
      items: [
        [
          '무엇을 익히나요?',
          '단어의 뜻과 문장 속 쓰임을 익힙니다. 예전에 만난 단어가 몬스터의 공격으로 다시 나오기 때문에, 단어장을 펴지 않아도 복습이 됩니다.'
        ],
        [
          '많이 어렵나요?',
          '단어는 다섯 레벨로 나뉩니다. cats 같은 쉬운 단어부터 어른도 사전을 찾아볼 만한 단어까지 있습니다.'
        ],
        ['비용이 드나요?', '워드 배틀은 무료입니다.'],
        [
          '무엇이 필요한가요?',
          '웹 브라우저와 트윈클 계정이 필요합니다. 만 14세 미만이면 학부모님께서 이메일로 가입을 승인해 주셔야 합니다. 게임 화면은 영어로 되어 있습니다.'
        ],
        ['하루에 얼마나 하나요?', '배틀은 하루 30번까지 할 수 있습니다.']
      ]
    },
    issueLink: '트윈클닷컴(twin-kle.com) 매거진 창간호에서 이 이야기 보기'
  }
};
