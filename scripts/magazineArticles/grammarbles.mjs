// The Grammarbles story from Twinkle World Issue 01, pages 8 and 9, plus
// Classic. Facts were checked against the game: worlds and levels in
// twinkle-api helpers/english/questMap.ts, bosses in MarbleRun/boss/catalog.ts,
// Classic's clock in controllers/content/model/grammarblesSession.ts. The
// practice questions were written for this page; none come from the game.
import { fight, fightCss, fightScript } from './fight.mjs';
import { art, esc, json, paragraphs, picture } from './page.mjs';

const slime = { image: 'boss-plural-slime', width: 598, height: 494, name: 'PLURAL SLIME', hp: 3 };
const covers = {
  quest: { name: 'grammarbles-quest', small: 600, large: 1000, width: 1000, height: 624 },
  classic: { name: 'grammarbles-classic', small: 600, large: 1000, width: 1000, height: 625 }
};
export const worlds = [
  ['Starter Village', 'AR 1–2'],
  ['Harbor Town', 'AR 3–5'],
  ['Windmill Hills', 'AR 3–5'],
  ['Forest of Clauses', 'TOEFL Junior'],
  ['Tense Canyon', 'TOEFL Junior'],
  ['Passive Glacier', 'TOEFL Junior'],
  ['Sky Library', 'TOEFL'],
  ['The Citadel', 'TOEFL (advanced)'],
  ['The Academy', 'SAT'],
  ['Logic Tower', 'LSAT']
];
const bosses = [
  ['kraken', 'The Ink Kraken', 2, 592, 408],
  ['elder-treant', 'Elder Treant', 4, 612, 567],
  ['tense-dragon', 'Tense Dragon', 5, 616, 488],
  ['librarian-sphinx', 'The Librarian Sphinx', 7, 539, 413],
  ['headmaster-hydra', 'Headmaster Hydra', 9, 552, 438],
  ['sovereign-of-syntax', 'The Sovereign of Syntax', 10, 552, 432]
];
// Classic's grades for choices this short: under this many seconds
const limits = [['S', 2.4], ['A', 3.6], ['B', 6], ['C', 8.4], ['D', 12], ['F', 0]];
const cover = (which, alt) =>
  `<figure>${picture(covers[which], alt, 'sizes="(max-width: 800px) 92vw, 760px" loading="lazy"')}</figure>`;

function crack(c) {
  return `<div class="wall" data-wall='${esc(json({ wrong: c.wrong, after: c.after }))}'>
<p class="bricks" lang="en">${c.words
    .map((word, i) => `<button type="button" data-brick${i === c.extra ? ' data-extra' : ''}>${esc(word)}</button>`)
    .join(' ')}</p>
<p class="result" role="status" tabindex="-1" data-result></p>
<details><summary>${esc(c.answerLabel)}</summary><p>${esc(c.after)}</p></details>
</div>`;
}

function race(r) {
  return `<div class="race" data-race='${esc(json({ ...r.live, after: r.rounds.map((round) => round.after) }))}'>
<p class="aim">${esc(r.ladder)}</p>
<ol class="ladder">${limits
    .map(([letter, seconds]) => `<li data-grade="${letter}"><b class="marble ${letter}">${letter}</b><span>${esc(seconds ? r.under.replace('{n}', seconds) : r.over)}</span></li>`)
    .join('')}</ol>
<div class="rail" data-rail aria-hidden="true">${r.rounds.map(() => '<b class="marble">?</b>').join('')}</div>
<button type="button" class="next" data-start hidden>${esc(r.start)}</button>
<ol class="rounds">${r.rounds
    .map(
      (round, i) => `<li data-round="${i}">
<p class="ask" lang="en" tabindex="-1" data-ask>${esc(round.ask)}</p>
<div class="choices" lang="en" data-choices>${round.choices
        .map((choice, n) => `<button type="button" data-choice${n === round.right ? ' data-right' : ''}>${esc(choice)}</button>`)
        .join('')}</div>
<details><summary>${esc(r.answerLabel)}</summary><p>${esc(`${round.choices[round.right]}. ${round.after}`)}</p></details>
</li>`
    )
    .join('\n')}</ol>
<div class="score" role="status" data-score></div>
<button type="button" class="next" data-next hidden>${esc(r.next)}</button>
</div>`;
}

function sections(t, playLink) {
  return `<section class="column arena">
<h2>${esc(t.boss.heading)}</h2>
<p>${esc(t.boss.intro)}</p>
${fight(t.boss, { ...slime, note: t.boss.world })}
<p class="note">${esc(t.boss.note)}</p>
</section>
<section class="column">
<h2>${esc(t.crack.heading)}</h2>
<p>${esc(t.crack.intro)}</p>
${crack(t.crack)}
<p class="note">${esc(t.crack.note)}</p>
</section>
<section class="column">
<h2>${esc(t.quest.heading)}</h2>
${paragraphs(t.quest.text)}
${cover('quest', t.quest.alt)}
<ol class="paper worlds">${worlds
    .map(([name, level], i) => `<li><div><b lang="en">${i + 1}. ${esc(name)}</b><span>${esc(t.quest.worlds[i])}</span></div><strong>${esc(level)}</strong></li>`)
    .join('')}</ol>
<p class="note">${esc(t.quest.levels)}</p>
</section>
<section class="column">
<h2>${esc(t.bosses.heading)}</h2>
<p>${esc(t.bosses.text)}</p>
<ul class="bosses">${bosses
    .map(([id, name, world, width, height]) => `<li><img src="${art}boss-${id}.webp" width="${width}" height="${height}" alt="" loading="lazy" /><b lang="en">${esc(name)}</b><span>${esc(t.bosses.world.replace('{n}', world))}</span></li>`)
    .join('')}</ul>
</section>
<section class="column">
<h2>${esc(t.classic.heading)}</h2>
${paragraphs(t.classic.text)}
${race(t.classic)}
${cover('classic', t.classic.alt)}
<p>${esc(t.classic.note)}</p>
</section>
<section class="column">
<h2>${esc(t.start.heading)}</h2>
<ol class="route">
${t.start.steps.map((step) => `<li>${esc(step)}</li>`).join('\n')}
</ol>
${playLink}
</section>`;
}

const css = `${fightCss}
.hero img{object-position:50% 62%}
.note{margin-top:1.1rem}
.arena .foe{margin:-1.25rem -1.25rem 0;padding:1.25rem;border-radius:18px 18px 0 0;background:linear-gradient(90deg,rgba(4,12,34,.2),rgba(4,12,34,.72)),url(${art}grammarbles-fort.webp) 50% 100%/cover;image-rendering:pixelated}
.arena .foe img{object-fit:contain}
.arena .hp i{width:clamp(34px,9vw,64px)}
.wall,.race{padding:1.25rem;border-radius:18px;background:var(--deep)}
.bricks{display:flex;flex-wrap:wrap;gap:6px;margin:0}
.bricks button{min-height:56px;padding:.4rem .9rem;border:0;border-radius:4px;background:#a65238;box-shadow:inset 0 -5px 0 #7d3a26;color:#fff;font:700 1.25rem/1.2 Ubuntu,Arial,sans-serif;cursor:pointer}
.bricks button:hover:enabled{background:#bb6044}
.bricks button:disabled{cursor:default;color:#fff}
.bricks button.smashed{background:transparent;box-shadow:none;outline:2px dashed var(--yellow);outline-offset:-2px;color:var(--yellow);text-decoration:line-through}
.wall .result{min-height:1.7em;margin-bottom:0}
.wall .result{outline:0}
.wall.live details{display:none}
.worlds li{flex-wrap:nowrap;align-items:center}
.worlds div{min-width:0}
.worlds b,.worlds li:last-child b{display:block;color:var(--ink);font:400 1.25rem/1.3 var(--display);white-space:normal}
.worlds span{font-size:1rem;line-height:1.5}
.worlds strong{flex:none;max-width:42%;color:var(--red);text-align:right}
.bosses{display:grid;grid-template-columns:repeat(3,1fr);gap:1.5rem 1rem;margin:1.5rem 0 0;padding:0;list-style:none;text-align:center}
.bosses img{display:block;width:100%;height:150px;object-fit:contain;image-rendering:pixelated}
.bosses b{display:block;margin-top:.6rem;font:400 1.1rem/1.25 var(--display)}
.bosses span{color:var(--aqua);font-size:1rem}
.rail{display:flex;gap:.6rem;margin-bottom:1rem}
.marble{display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:radial-gradient(circle at 33% 27%,rgba(255,255,255,.95) 0,rgba(255,255,255,.5) 9%,rgba(255,255,255,0) 26%),radial-gradient(circle,transparent 58%,rgba(8,4,32,.55)),var(--glass,#33426b);color:#fff;font:700 1.25rem/1 Ubuntu,Arial,sans-serif;text-shadow:0 1px 2px #0a0628}
.marble.S{--glass:#e0a100}.marble.A{--glass:#e0348f}.marble.B{--glass:#ff8c00}.marble.C{--glass:#ff69b4}.marble.D{--glass:#418ceb}.marble.F{--glass:#7a8399}
.race ol{list-style:none;margin:0;padding:0}
.race .aim{margin:0 0 .6rem;font-weight:700}
.ladder{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:.25rem;margin-bottom:1.25rem!important;text-align:center}
.ladder .marble{width:36px;height:36px;margin:0 auto .3rem;font-size:1rem}
.ladder span{display:block;font-size:.95rem;line-height:1.25;white-space:nowrap;color:#c9d6f2}
.ladder li{padding:.5rem .1rem;border:2px solid transparent;border-radius:12px}
.ladder li.got{border-color:var(--yellow);background:#1b3560}
.rounds li+li{margin-top:1.75rem}
.race.live .rounds li{margin:0}
.race.live .rounds li:not(.now),.race.live details{display:none}
.race .ask{outline:0}
.race .choices{grid-template-columns:repeat(2,minmax(0,1fr))}
.race .choices.waiting{visibility:hidden}
.race.idle .rounds,.race.idle .score{display:none}
.score{min-height:9.5rem;margin:1rem 0}
.score p{margin:.35rem 0 0}
.score .shout{display:flex;align-items:center;gap:.9rem;margin:0;font:400 1.7rem/1.2 var(--display)}
.score .marble{flex:none;width:72px;height:72px;font-size:2rem;animation:pop .45s cubic-bezier(.2,1.6,.4,1)}
.score .best{color:var(--yellow)}
.score .best .marble{width:96px;height:96px;font-size:2.8rem;box-shadow:0 0 0 4px #fff5c8,0 0 28px #ffc400}
.score .best.all{font-size:2rem}
@keyframes pop{from{transform:scale(.2)}}
@media (prefers-reduced-motion:reduce){.score .marble{animation:none}}
@media (max-width:640px){.bosses{grid-template-columns:repeat(2,1fr)}.bosses img{height:120px}.bricks button{padding:.4rem .7rem;font-size:1.15rem}.worlds{padding-inline:1.1rem}}
`;

// Classic's clock for choices this short is 12 seconds: S under a fifth of it,
// then A, B, C and D at 30, 50, 70 and 100 percent.
const script = `${fightScript}
document.querySelectorAll('[data-wall]').forEach(function (wall) {
  var text = JSON.parse(wall.dataset.wall);
  var bricks = wall.querySelectorAll('[data-brick]');
  var result = wall.querySelector('[data-result]');
  bricks.forEach(function (brick) {
    brick.addEventListener('click', function () {
      if (!('extra' in brick.dataset)) { result.textContent = text.wrong; return; }
      brick.classList.add('smashed');
      bricks.forEach(function (other) { other.disabled = true; });
      result.textContent = text.after;
      result.focus();
    });
  });
  wall.classList.add('live');
});
document.querySelectorAll('[data-race]').forEach(function (race) {
  var text = JSON.parse(race.dataset.race);
  var find = function (name) { return race.querySelector('[data-' + name + ']'); };
  var rounds = race.querySelectorAll('[data-round]');
  var marbles = find('rail').children;
  var score = find('score');
  var steps = race.querySelectorAll('[data-grade]');
  var start = find('start');
  var next = find('next');
  var round = 0;
  var began = 0;
  var penalty = 0;
  function line(words, name) {
    var p = document.createElement('p');
    p.className = name || '';
    p.textContent = words;
    score.append(p);
    return p;
  }
  function climb(letter) {
    steps.forEach(function (step) { step.classList.toggle('got', step.dataset.grade === letter); });
  }
  function show() {
    rounds.forEach(function (item, i) { item.classList.toggle('now', i === round); });
    var choices = rounds[round].querySelector('[data-choices]');
    choices.classList.add('waiting');
    score.textContent = '';
    climb('');
    rounds[round].querySelector('[data-ask]').focus();
    penalty = 0;
    setTimeout(function () {
      choices.classList.remove('waiting');
      began = performance.now();
    }, 1500);
  }
  function grade(ms) {
    return ms < 2400 ? 'S' : ms < 3600 ? 'A' : ms < 6000 ? 'B' : ms < 8400 ? 'C' : ms < 12000 ? 'D' : 'F';
  }
  rounds.forEach(function (item, i) {
    var choices = item.querySelectorAll('[data-choice]');
    choices.forEach(function (choice) {
      choice.addEventListener('click', function () {
        if (!('right' in choice.dataset)) {
          penalty += 2000;
          choice.classList.add('miss');
          choice.disabled = true;
          score.textContent = '';
          line(text.wrong);
          item.querySelector('[data-choice]:enabled').focus();
          return;
        }
        var ms = performance.now() - began + penalty;
        var letter = grade(ms);
        choice.classList.add('right');
        choices.forEach(function (other) { other.disabled = true; });
        marbles[i].textContent = letter;
        marbles[i].classList.add(letter);
        climb(letter);
        score.textContent = '';
        var allS = i === rounds.length - 1 && [].every.call(marbles, function (m) { return m.textContent === 'S'; });
        var shout = line(allS ? text.allS : text.shout[letter], 'shout' + (letter === 'S' ? ' best' : '') + (allS ? ' all' : ''));
        var big = document.createElement('b');
        big.className = 'marble ' + letter;
        big.textContent = letter;
        big.setAttribute('aria-hidden', 'true');
        shout.prepend(big);
        // cut, never rounded up: 2.39 seconds is an S, not "2.4"
        line(text.time.replace('{seconds}', (Math.floor(ms / 100) / 10).toFixed(1)));
        line(text.after[i]);
        next.textContent = i === rounds.length - 1 ? text.again : text.next;
        next.hidden = false;
        next.focus();
      });
    });
  });
  start.addEventListener('click', function () {
    start.hidden = true;
    race.classList.remove('idle');
    show();
  });
  next.addEventListener('click', function () {
    next.hidden = true;
    round += 1;
    if (round === rounds.length) {
      round = 0;
      [].forEach.call(marbles, function (marble) { marble.className = 'marble'; marble.textContent = '?'; });
      race.querySelectorAll('[data-choice]').forEach(function (choice) {
        choice.disabled = false;
        choice.classList.remove('right', 'miss');
      });
    }
    show();
  });
  race.classList.add('live', 'idle');
  start.hidden = false;
});
`;

const words = ['My', 'sister', 'is', 'more', 'taller', 'than', 'our', 'dad.'];
const rounds = [
  { ask: 'My cat ____ on the sofa every afternoon.', choices: ['sleep', 'sleeping', 'sleeps', 'to sleep'], right: 2 },
  { ask: 'We ____ a movie last night.', choices: ['watched', 'watch', 'watches', 'watching'], right: 0 },
  { ask: 'I have known her ____ 2024.', choices: ['for', 'during', 'at', 'since'], right: 3 }
];
const turns = [
  { move: 'Fill the gap', ask: 'Three ____ are hiding under the bridge.', choices: ['slime', 'slimes', 'a slime'], right: 1, hit: 1 },
  { move: 'Which way?', choices: ['She has a umbrella.', 'She has an umbrella.'], right: 1, hit: 1 },
  { move: 'Fill the gap', ask: 'Two ____ are waiting at the castle gate.', choices: ['childs', 'childrens', 'children'], right: 2, hit: 1 }
];
const withNotes = (list, notes) => list.map((item, i) => ({ ...item, ...notes[i] }));

export default {
  sections,
  css,
  script,
  issue: 1,
  slug: 'grammarbles',
  page: 8,
  play: '/grammarbles?tour=grammarbles',
  published: '2026-12-24',
  modified: '2026-12-24',
  hero: { name: 'grammarbles-hero', small: 1000, large: 1400, width: 1400, height: 788 },
  share: 'grammarbles-share.jpg',
  en: {
    title: 'Grammarbles: an English grammar game with 34 boss fights',
    description:
      'Beat a grammar boss, crack a wall and race the clock right on this page. The game’s ten worlds climb from plurals and articles to TOEFL, SAT and LSAT level.',
    heroAlt:
      'Starter Village in pixel art: cottages with A, B and C on their roofs, and a path that winds past a fort to a castle on the hill.',
    kicker: 'Grammarbles',
    heading: 'Grammar, but with bosses',
    deck: 'Roll your marble through ten worlds by getting English sentences right. A boss is waiting in every fort and castle.',
    play: 'Play Grammarbles',
    boss: {
      heading: 'Beat your first boss',
      intro: 'Plural Slime guards the first fort. On this page, three right answers will do it.',
      world: 'World 1',
      answerLabel: 'Show the answer',
      wrong: 'Not that one. Have another look.',
      next: 'Next turn',
      won: 'You beat Plural Slime!',
      turns: withNotes(turns, [
        { after: 'Hit! Three is more than one, so slime needs an s.' },
        { ask: 'Which sentence is right?', after: 'Hit! Umbrella starts with a vowel sound, so it takes an.' },
        { after: 'One child, two children. No s needed.' }
      ]),
      note: 'The real fight has seven questions, and faster answers do more damage. When the boss changes its attack, you get a chance to counter for a big extra hit.'
    },
    crack: {
      heading: 'Smash the wall',
      intro: 'In the second world, cracked walls block the road. One word in this sentence shouldn’t be there. Tap it.',
      words,
      extra: 3,
      answerLabel: 'Show the answer',
      wrong: 'That one can stay. Read the sentence again without another word.',
      after: 'Smash! Taller already means “more tall”, so more has to go.',
      note: 'New obstacles keep coming. Later you’ll put broken sentences back in order and stomp on every sentence with a mistake.'
    },
    quest: {
      heading: 'Quest: ten worlds to climb',
      text: [
        'Quest is the adventure. Five right answers clear a practice stop, and your grade there comes from accuracy, not speed. Miss a question and you get an explanation, then another try later in the run.'
      ],
      alt: 'The Quest cover: a glass marble with wings rolls toward a rainbow castle while a slime and a bat watch from the grass.',
      worlds: [
        'a, an and the, plurals, basic tenses',
        'comparisons, prepositions, if sentences',
        'word forms, verbs that are easy to mix up',
        'relative clauses, more tenses',
        'the passive, modal verbs, linking words',
        'reported speech, wishes, emphasis',
        'all of it again, at a higher level',
        'inversion and other advanced patterns',
        'punctuation, sentence structure, clear writing',
        'if, only if, some, most: reading for logic'
      ],
      levels: 'These levels are Twinkle’s own guide to how hard each world is. They aren’t official test scores.'
    },
    bosses: {
      heading: 'Who’s waiting for you',
      text: 'There are 34 bosses, and each one fights in its own way. Here are six of them.',
      world: 'World {n}'
    },
    classic: {
      heading: 'Classic: race the clock',
      text: [
        'Classic is short and fast. Every right answer becomes a marble, and speed decides its grade. S is the best one there is, even higher than an A. A wrong tap costs you two seconds.',
        'Try three questions with the game’s real timing.'
      ],
      ladder: 'Beat these times to get each marble:',
      under: '{n}s',
      over: '12s+',
      start: 'Start the clock',
      next: 'Next question',
      answerLabel: 'Show the answer',
      rounds: withNotes(rounds, [
        { after: 'One cat, every afternoon: sleeps.' },
        { after: 'Last night is over, so it’s watched.' },
        { after: '2024 is when it started, so it’s since.' }
      ]),
      live: {
        wrong: 'Not that one. Two seconds added!',
        time: 'You answered in {seconds} seconds.',
        shout: {
          S: 'S! The highest grade there is!',
          A: 'A! Just one step below S.',
          B: 'B! Good. Can you go faster?',
          C: 'C. You got it. Now speed up!',
          D: 'D. Just in time!',
          F: 'F. Right answer, but the clock ran out.'
        },
        allS: 'All S! A perfect round!',
        next: 'Next question',
        again: 'Play again'
      },
      alt: 'The Classic cover: glass marbles race past a giant stopwatch.',
      note: 'The real game has five levels a day with ten questions each. You need 700 of 1,000 points to pass a level, and failing one ends Classic for the day.'
    },
    start: {
      heading: 'Start your first run',
      steps: [
        'Make a free Twinkle account.',
        'Pick Zero or Ciel as your guide, then choose Quest.',
        'Press Play on the first stop in Starter Village.'
      ]
    },
    parents: {
      heading: 'For parents',
      items: [
        [
          'What does my child practice?',
          'English grammar in whole sentences, from articles and plurals up to the punctuation and sentence structure tested on the SAT. The last world is about reading logical statements carefully.'
        ],
        [
          'Quest or Classic?',
          'Start with Quest. Its practice stops grade accuracy, not speed, and explain every miss. Classic suits a child who already knows the basics and wants a quick daily challenge.'
        ],
        [
          'What do we need?',
          'A web browser on a computer, tablet or phone, and a Twinkle account.'
        ]
      ]
    },
    issueLink: 'See this story in Twinkle World, Issue 01'
  },
  ko: {
    title: '영어 문법 게임 Grammarbles(그래마블스): 보스 34마리와 겨루는 영문법',
    description:
      '초등 영문법부터 TOEFL Junior, TOEFL, SAT 수준까지 게임으로 익힙니다. 문법 보스전, 틀린 단어 찾기, 스피드 문제를 이 페이지에서 바로 해 볼 수 있습니다.',
    heroAlt:
      '도트 그림으로 그린 Starter Village. 지붕에 A, B, C가 적힌 집들을 지나 요새와 언덕 위의 성까지 길이 이어진다.',
    kicker: '그래마블스 Grammarbles',
    heading: '영문법으로 보스를 물리치세요',
    deck: '올바른 영어 문장을 고르면 구슬이 앞으로 굴러갑니다. 열 개의 월드를 지나는 동안 요새와 성마다 보스가 기다립니다.',
    play: 'Grammarbles 시작하기',
    boss: {
      heading: '첫 번째 보스를 이겨 보세요',
      intro: '첫 요새는 Plural Slime이 지키고 있습니다. 이 페이지에서는 세 문제를 맞히면 이깁니다.',
      world: '월드 1',
      answerLabel: '정답 보기',
      wrong: '아쉽습니다. 다시 한번 골라 보세요.',
      next: '다음 턴',
      won: 'Plural Slime을 이겼습니다!',
      turns: withNotes(turns, [
        { after: '명중! 셋은 하나보다 많으니 slime에 s를 붙입니다.' },
        { ask: '어느 문장이 맞을까요?', after: '명중! umbrella는 모음 소리로 시작하므로 an을 씁니다.' },
        { after: 'child의 복수형은 children입니다. s는 붙이지 않습니다.' }
      ]),
      note: '실제 보스전은 일곱 문제입니다. 빨리 맞힐수록 보스의 체력이 많이 줄어듭니다. 보스의 공격이 바뀔 때 반격 문제를 맞히면 큰 피해를 더 줄 수 있습니다.'
    },
    crack: {
      heading: '벽을 깨뜨려 보세요',
      intro: '두 번째 월드에서는 금이 간 벽이 길을 막습니다. 이 문장에는 필요 없는 단어가 하나 있습니다. 찾아서 눌러 보세요.',
      words,
      extra: 3,
      answerLabel: '정답 보기',
      wrong: '그 단어는 필요합니다. 다른 단어를 빼고 문장을 다시 읽어 보세요.',
      after: '와르르! taller에 이미 ‘더’라는 뜻이 있어서 more는 필요 없습니다.',
      note: '월드가 올라갈수록 새로운 장애물이 나옵니다. 흩어진 문장을 순서대로 맞추기도 하고, 틀린 문장을 모두 찾아 밟기도 합니다.'
    },
    quest: {
      heading: 'Quest: 열 개의 월드를 오르는 모험',
      text: [
        '연습 구간은 다섯 문제를 맞히면 통과합니다. 여기서는 속도보다 정확도가 중요합니다. 틀리면 설명을 읽고, 조금 뒤에 다시 풀어 볼 수 있습니다.'
      ],
      alt: 'Quest 표지. 날개 달린 유리구슬이 무지개 뜬 성을 향해 굴러가고, 풀숲에서 슬라임과 박쥐가 지켜본다.',
      worlds: [
        '관사, 복수형, 기본 시제',
        '비교급, 전치사, if 조건문',
        '품사 형태, 헷갈리는 동사',
        '관계사절, 여러 가지 시제',
        '수동태, 조동사, 접속사',
        '간접화법, wish 가정법, 강조',
        '앞에서 배운 문법을 더 높은 수준으로',
        '도치를 비롯한 고급 문형',
        '문장 부호, 문장 구조, 간결한 표현',
        'if, only if, some, most를 정확히 읽는 논리'
      ],
      levels: 'AR, TOEFL, SAT 등은 월드의 난이도를 알기 쉽게 나타낸 트윈클닷컴의 자체 기준이며, 공인 점수가 아닙니다.'
    },
    bosses: {
      heading: '이런 보스들이 기다립니다',
      text: '보스는 모두 34마리이고, 저마다 다른 방식으로 공격합니다. 그중 여섯을 소개합니다.',
      world: '월드 {n}'
    },
    classic: {
      heading: 'Classic: 시간과 겨루는 스피드 게임',
      text: [
        'Classic은 짧고 빠릅니다. 문제를 맞힐 때마다 등급이 적힌 구슬을 받고, 등급은 속도로 정해집니다. 가장 높은 등급은 A보다도 위인 S입니다. 잘못 누르면 2초가 더해집니다.',
        '실제 게임과 같은 시간 기준으로 세 문제를 풀어 보세요.'
      ],
      ladder: '이 시간보다 빨리 맞히면 받는 구슬입니다.',
      under: '{n}초',
      over: '12초+',
      start: '시작하기',
      next: '다음 문제',
      answerLabel: '정답 보기',
      rounds: withNotes(rounds, [
        { after: '고양이 한 마리가 매일 하는 일이므로 sleeps입니다.' },
        { after: 'last night은 지난 일이므로 watched입니다.' },
        { after: '2024년은 알기 시작한 때이므로 since를 씁니다.' }
      ]),
      live: {
        wrong: '아쉽습니다. 2초가 더해졌습니다!',
        time: '{seconds}초 만에 맞혔습니다.',
        shout: {
          S: 'S등급! 최고 등급입니다!',
          A: 'A등급! S까지 한 단계 남았습니다.',
          B: 'B등급! 조금만 더 빨리 풀어 보세요.',
          C: 'C등급. 맞혔으니 이제 속도를 올려 보세요!',
          D: 'D등급. 아슬아슬했습니다!',
          F: 'F등급. 정답이지만 시간이 지났습니다.'
        },
        allS: '전부 S! 완벽합니다!',
        next: '다음 문제',
        again: '다시 하기'
      },
      alt: 'Classic 표지. 유리구슬들이 커다란 초시계 옆을 빠르게 지나간다.',
      note: '실제 게임은 하루에 다섯 레벨이고 레벨마다 열 문제가 나옵니다. 1,000점 중 700점 이상이면 다음 레벨로 갑니다. 통과하지 못하면 그날의 Classic은 끝납니다.'
    },
    start: {
      heading: '첫 게임을 시작하는 방법',
      steps: [
        '트윈클닷컴 계정을 무료로 만듭니다.',
        '안내해 줄 캐릭터(Zero 또는 Ciel)를 고르고 Quest를 선택합니다.',
        'Starter Village의 첫 구간에서 Play를 누릅니다.'
      ]
    },
    parents: {
      heading: '학부모님 Q&A',
      join: {
        button: '학부모이신가요?',
        text: '트윈클닷컴이 어떤 곳인지 살펴보시고 학부모 계정을 만드실 수 있습니다.'
      },
      items: [
        [
          '무엇을 익히나요?',
          '문장 속에서 영문법을 익힙니다. 관사와 복수형에서 시작해 SAT에 나오는 문장 부호와 문장 구조까지 이어집니다. 마지막 월드에서는 논리적인 문장을 정확히 읽는 연습을 합니다.'
        ],
        [
          'Quest와 Classic 중 무엇부터 시작할까요?',
          'Quest를 권합니다. 연습 구간은 속도가 아니라 정확도로 등급을 매기고, 틀린 문제마다 설명이 나옵니다. Classic은 기초를 익힌 아이가 매일 짧게 도전하기 좋습니다.'
        ],
        [
          '무엇이 필요한가요?',
          '컴퓨터, 태블릿, 휴대폰의 웹 브라우저와 트윈클닷컴 계정이 필요합니다. 게임 화면과 문제는 영어로 되어 있습니다.'
        ]
      ]
    },
    issueLink: '트윈클닷컴(twin-kle.com) 매거진 창간호에서 이 이야기 보기'
  }
};
