// The Alzebra story from Twinkle World Issue 01, pages 4 and 5. Every battle
// fact here was checked against the game: see
// projects/twinkle-world/alzebra-battle-review/README.md.
import { art, esc, json, paragraphs, picture } from './page.mjs';

const shot = { name: 'alzebra-battle', small: 800, large: 1600, width: 2272, height: 1360 };

const piece = (file, alt, kind) =>
  `<img class="piece ${kind}" src="${art}${file}.webp" width="80" height="80" alt="${esc(alt)}" />`;

function board(p) {
  const embers = (n) => piece('ember', p.ember, 'ember').repeat(n);
  const pan = (side, label, pieces) =>
    `<div class="side"><div class="pan" role="group" aria-label="${esc(label)}" data-pan="${side}">${pieces}</div>
<button type="button" data-add="${side}" aria-label="${esc(`${p.add}: ${label}`)}" hidden>${piece('frost-shard', '', 'mini')}${esc(p.add)}</button></div>`;
  return `<div class="board" data-puzzle='${esc(
    json({
      art,
      start: p.start,
      uneven: p.uneven,
      melting: p.melting,
      solved: p.solved,
      frost: p.frost
    })
  )}'>
<div class="pans">${pan('left', p.left, piece('egg-v1', p.egg, 'egg') + embers(1))}
<span class="equals" data-equals>=</span>
${pan('right', p.right, embers(4))}</div>
<p class="status" role="status" data-status>${esc(p.start)}</p>
<button type="button" class="reset" data-reset hidden>${esc(p.reset)}</button>
<details><summary>${esc(p.answerLabel)}</summary><p>${esc(p.answer)}</p></details>
</div>`;
}

function sections(t, playLink) {
  return `<section class="column">
<h2>${esc(t.battle.heading)}</h2>
${paragraphs(t.battle.before)}
<figure>${picture(shot, t.battle.shotAlt, 'sizes="(max-width: 800px) 92vw, 760px" loading="lazy"')}</figure>
<p>${esc(t.battle.after)}</p>
</section>
<section class="column">
<h2>${esc(t.puzzle.heading)}</h2>
<p>${esc(t.puzzle.intro)}</p>
${board(t.puzzle)}
</section>
<section class="column">
<h2>${esc(t.algebra.heading)}</h2>
<p>${esc(t.algebra.key)}</p>
<ol class="paper">
${t.algebra.steps.map(([line, note]) => `<li><b>${esc(line)}</b><span>${esc(note)}</span></li>`).join('\n')}
</ol>
<p>${esc(t.algebra.after)}</p>
</section>
<section class="column">
<h2>${esc(t.start.heading)}</h2>
<ol class="route">
${t.start.steps.map((step) => `<li>${esc(step)}</li>`).join('\n')}
</ol>
${playLink}
</section>`;
}

// Plays by the game's rules: a piece on one side unbalances the board until
// the other side gets the same piece, then fire and frost cancel in pairs.
const script = `
document.querySelectorAll('[data-puzzle]').forEach(function (board) {
  var text = JSON.parse(board.dataset.puzzle);
  var pans = {};
  var starts = {};
  var added = {};
  var timer;
  var equals = board.querySelector('[data-equals]');
  var status = board.querySelector('[data-status]');
  var reset = board.querySelector('[data-reset]');
  var buttons = board.querySelectorAll('[data-add]');
  board.querySelectorAll('[data-pan]').forEach(function (pan) {
    pans[pan.dataset.pan] = pan;
    starts[pan.dataset.pan] = pan.innerHTML;
  });
  function restart() {
    clearTimeout(timer);
    added = {};
    Object.keys(pans).forEach(function (side) { pans[side].innerHTML = starts[side]; });
    equals.textContent = '=';
    equals.classList.remove('uneven');
    status.textContent = text.start;
    buttons.forEach(function (button) { button.hidden = false; button.disabled = false; });
    reset.hidden = true;
  }
  function melt() {
    var pairs = [];
    Object.keys(pans).forEach(function (side) {
      var embers = pans[side].querySelectorAll('.ember');
      pairs.push(embers[embers.length - 1], pans[side].querySelector('.frost'));
    });
    pairs.forEach(function (piece) { piece.classList.add('melt'); });
    timer = setTimeout(function () {
      pairs.forEach(function (piece) { piece.remove(); });
      status.textContent = text.solved;
    }, 500);
  }
  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      var side = button.dataset.add;
      if (added[side]) return;
      added[side] = true;
      var frost = new Image(80, 80);
      frost.src = text.art + 'frost-shard.webp';
      frost.alt = text.frost;
      frost.className = 'piece frost';
      pans[side].appendChild(frost);
      reset.hidden = false;
      var level = added.left && added.right;
      equals.textContent = level ? '=' : '≠';
      equals.classList.toggle('uneven', !level);
      status.textContent = level ? text.melting : text.uneven;
      if (level) {
        reset.focus();
        timer = setTimeout(melt, 900);
      } else {
        buttons.forEach(function (other) { if (other !== button) other.focus(); });
      }
      button.disabled = true;
    });
  });
  reset.addEventListener('click', function () { restart(); buttons[0].focus(); });
  restart();
});
`;

export default {
  sections,
  script,
  issue: 1,
  slug: 'alzebra',
  page: 4,
  play: '/app/2813',
  published: '2026-12-24',
  modified: '2026-12-24',
  hero: { name: 'alzebra-hero', small: 1000, large: 2000, width: 2172, height: 724 },
  share: 'alzebra-share.jpg',
  en: {
    title: 'Alzebra: an algebra game where solving for x casts a spell',
    description:
      'Melt fire with frost, keep both sides level and free the egg. The egg is x. Try an Alzebra battle right on this page, then play Chapter 1 free.',
    heroAlt:
      'A yarn wizard in a teal hat throws a glowing thread at a bubble blown by Foamlet, a round crocheted sea creature.',
    kicker: 'Alzebra',
    heading: 'Solve for x and your spell fires',
    deck: 'A Foamlet is about to blow a bubble at you. On the board are an egg, some fire and some frost. Get the egg alone on its side and you win the duel.',
    play: 'Play Alzebra',
    battle: {
      heading: 'Your first battle',
      before: [
        'The board has two sides with an equals sign between them. Your first Foamlet puts an egg, an ember and a frost shard on the left, and two embers on the right.',
        'Drag the frost shard onto the ember next to it. Fire and frost cancel out, so both disappear. Now there is one egg on the left and two embers on the right. The egg is worth two, and your spell goes off.'
      ],
      shotAlt:
        'An Alzebra battle on a knitted beach. Foamlet floats on the left. On the board, an egg, an ember and a frost shard sit opposite two embers.',
      after:
        'Foamlet keeps attacking while you think. Land your spell as it winds up and the bubbles never reach you.'
    },
    puzzle: {
      heading: 'Another Foamlet! Your turn',
      intro:
        'This time the frost is in your tray, and there is plenty of it. Where does it go?',
      left: 'Left side',
      right: 'Right side',
      add: 'Put frost here',
      reset: 'Start over',
      start: 'Get the egg alone on its side.',
      uneven: 'Uneven! Give the other side the same piece.',
      melting: 'Level again. Fire and frost cancel out…',
      solved: 'Three embers left, so the egg is worth 3. Your spell fires!',
      answerLabel: 'Show the answer',
      answer:
        'One frost shard on each side. A pair melts on both sides and three embers remain.',
      egg: 'egg',
      ember: 'ember',
      frost: 'frost shard'
    },
    algebra: {
      heading: 'That was algebra',
      key: 'The egg is x. An ember is +1 and a frost shard is −1. Written down, the second battle looks like this:',
      steps: [
        ['x + 1 = 4', 'The board at the start'],
        ['x + 1 − 1 = 4 − 1', 'Frost on both sides'],
        ['x = 3', 'The pairs melt']
      ],
      after:
        'When you win, Alzebra can replay your own moves as an equation, line by line.'
    },
    parents: {
      heading: 'For parents',
      items: [
        [
          'What math does it cover?',
          'Chapter 1 is about equations with one unknown, which students in Korea meet in the first year of middle school. The first battles use pictures in place of numbers, so a younger child can start before seeing x in class.'
        ],
        ['What does it cost?', 'Chapter 1 is free.'],
        [
          'What do we need?',
          'A web browser on a computer, tablet or phone. You can try it before making an account.'
        ]
      ]
    },
    start: {
      heading: 'Find your first Foamlet',
      steps: [
        'Follow the lanterns to town and sleep at the inn.',
        'In the morning, look for a Foamlet on the beach.',
        'Choose FIGHT.'
      ]
    },
    issueLink: 'See this story in Twinkle World, Issue 01'
  },
  ko: {
    title: '알제브라(Alzebra): 방정식을 풀면 마법이 나가는 수학 게임',
    description:
      '불씨와 얼음을 지우고 양쪽의 균형을 맞춰 알만 남겨 보세요. 그 알이 바로 x입니다. 중1 일차방정식을 퍼즐 배틀로 만나는 게임, 이 페이지에서 바로 한 판 해 볼 수 있습니다.',
    heroAlt:
      '청록색 모자를 쓴 털실 마법사가 바다 생물 폼렛이 부는 거품을 향해 빛나는 실을 던지는 그림',
    kicker: '알제브라 Alzebra',
    heading: '방정식을 풀면 마법이 나갑니다',
    deck: '폼렛이 거품을 불며 공격해 옵니다. 판 위에는 알 하나와 불씨, 얼음 조각이 있습니다. 한쪽에 알만 남기면 마법이 나갑니다.',
    play: '알제브라 시작하기',
    battle: {
      heading: '첫 번째 배틀',
      before: [
        '판은 등호를 사이에 두고 둘로 나뉩니다. 처음 만나는 폼렛의 판에는 왼쪽에 알, 불씨, 얼음 조각이 하나씩 있고 오른쪽에 불씨가 두 개 있습니다.',
        '얼음 조각을 옆에 있는 불씨 위로 끌어다 놓으면 둘이 함께 녹아 사라집니다. 이제 왼쪽에는 알 하나, 오른쪽에는 불씨 두 개가 남습니다. 알의 값은 2, 그 순간 마법이 나갑니다.'
      ],
      shotAlt:
        '털실로 짠 해변에서 벌어지는 알제브라 배틀 화면. 왼쪽에 폼렛이 떠 있고, 판에는 알, 불씨, 얼음 조각이 불씨 두 개와 마주 보고 있다.',
      after:
        '생각하는 동안에도 폼렛은 공격을 준비합니다. 그때 마법이 맞으면 거품 공격이 멈춥니다.'
    },
    puzzle: {
      heading: '폼렛이 또 나타났습니다! 직접 풀어 보세요',
      intro:
        '이번에는 얼음 조각이 보관함에 있고, 얼마든지 꺼낼 수 있습니다. 어디에 놓아야 할까요?',
      left: '왼쪽',
      right: '오른쪽',
      add: '여기에 얼음 놓기',
      reset: '처음부터',
      start: '한쪽에 알만 남겨 보세요.',
      uneven: '균형이 깨졌습니다! 반대쪽에도 똑같이 놓아 보세요.',
      melting: '다시 균형이 맞았습니다. 불씨와 얼음이 녹습니다…',
      solved: '불씨 세 개가 남았으니 알의 값은 3입니다. 마법 발사!',
      answerLabel: '정답 보기',
      answer:
        '양쪽에 얼음 조각을 하나씩 놓습니다. 양쪽에서 한 쌍씩 녹고 불씨 세 개가 남습니다.',
      egg: '알',
      ember: '불씨',
      frost: '얼음 조각'
    },
    algebra: {
      heading: '방금 방정식을 풀었습니다',
      key: '알은 x, 불씨는 +1, 얼음 조각은 −1입니다. 두 번째 배틀을 식으로 쓰면 이렇습니다.',
      steps: [
        ['x + 1 = 4', '처음 판'],
        ['x + 1 − 1 = 4 − 1', '양쪽에 얼음 하나씩'],
        ['x = 3', '한 쌍씩 녹은 뒤']
      ],
      after:
        '배틀에서 이기면 내가 한 동작을 한 줄 한 줄 수식으로 다시 볼 수 있습니다.'
    },
    parents: {
      heading: '학부모님 Q&A',
      items: [
        [
          '어떤 수학을 다루나요?',
          '1장은 중학교 1학년 과정의 일차방정식을 다룹니다. 첫 배틀은 숫자 대신 그림으로 풀기 때문에 학교에서 x를 배우기 전인 아이도 시작할 수 있습니다.'
        ],
        ['비용이 드나요?', '1장은 무료입니다.'],
        [
          '무엇이 필요한가요?',
          '컴퓨터, 태블릿, 휴대폰의 웹 브라우저만 있으면 됩니다. 가입하기 전에 먼저 해 볼 수 있습니다. 게임 화면은 영어로 되어 있습니다.'
        ]
      ]
    },
    start: {
      heading: '첫 폼렛을 만나러 가는 길',
      steps: [
        '등불을 따라 마을로 가서 여관에서 하룻밤 잡니다.',
        '아침이 되면 해변에서 폼렛을 찾습니다.',
        'FIGHT를 누릅니다.'
      ]
    },
    issueLink: '트윈클닷컴(twin-kle.com) 매거진 창간호에서 이 이야기 보기'
  }
};
