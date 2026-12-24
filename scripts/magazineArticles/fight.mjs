// A turn-by-turn fight a reader can win on the page. Without scripts it reads
// as a list of questions with their answers.
import { art, esc, json } from './page.mjs';

export function fight(b, foe) {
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
<div class="foe"><img src="${art}${foe.image}.webp" width="${foe.width}" height="${foe.height}" alt="" data-foe /><div><b>${esc(foe.name)}</b> <span>${esc(foe.note)}</span><div class="hp" role="img" aria-label="HP ${foe.hp} / ${foe.hp}" data-hp>${'<i></i>'.repeat(foe.hp)}</div></div></div>
<ol>${turns.join('\n')}</ol>
<p class="result" role="status" tabindex="-1" data-result></p>
<button type="button" class="next" data-next hidden>${esc(b.next)}</button>
</div>`;
}

export const fightCss = `
.fight{padding:1.25rem;border-radius:18px;background:var(--deep)}
.foe{display:flex;align-items:center;gap:1rem}
.foe img{width:132px;height:132px;image-rendering:pixelated}
.fight .result{outline:0}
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
@media (max-width:640px){.foe img{width:104px;height:104px}}
@media (prefers-reduced-motion:reduce){.foe img.hit{animation:none}}
`;

export const fightScript = `
document.querySelectorAll('[data-fight]').forEach(function (fight) {
  var text = JSON.parse(fight.dataset.fight);
  var turns = fight.querySelectorAll('[data-turn]');
  var hp = fight.querySelector('[data-hp]');
  var foe = fight.querySelector('[data-foe]');
  var result = fight.querySelector('[data-result]');
  var next = fight.querySelector('[data-next]');
  var full = hp.children.length;
  var left = full;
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
        hp.setAttribute('aria-label', 'HP ' + left + ' / ' + full);
        hp.querySelectorAll('i').forEach(function (bar, n) { bar.classList.toggle('gone', n >= left); });
        foe.classList.remove('hit');
        void foe.offsetWidth;
        foe.classList.add(left ? 'hit' : 'beaten');
        result.textContent = text.after[i] + (left ? '' : ' ' + text.won);
        if (left) { next.hidden = false; next.focus(); } else result.focus();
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
