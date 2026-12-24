// Shared look and the small battle board for Twinkle World article pages.
// Colors follow the printed magazine: navy, yellow, aqua and cream felt.
export const css = `
:root{--navy:#071535;--deep:#040c22;--felt:#183f69;--thread:#95ddf5;--yellow:#ffdf2b;--aqua:#4aeed3;--cream:#ffebc1;--ink:#0b1533;--red:#ab253c;--display:'Lilita One','Arial Black',sans-serif;--body:Ubuntu,Arial,sans-serif}
:lang(ko){--display:Jua,'Apple SD Gothic Neo',sans-serif;--body:'Nanum Gothic','Apple SD Gothic Neo',sans-serif}
*{box-sizing:border-box}
body{margin:0;background:var(--navy);color:#fff;font:400 1.125rem/1.7 var(--body);-webkit-text-size-adjust:100%}
:lang(ko) body{word-break:keep-all;overflow-wrap:anywhere}
img{max-width:100%;height:auto}
a{color:var(--aqua)}
:focus-visible{outline:3px solid var(--aqua);outline-offset:3px}
.column{width:min(760px,100% - 2.5rem);margin-inline:auto}
.top{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:.4rem 1.25rem;background:var(--deep)}
.top a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}
.brand{font:400 1.35rem/1 var(--display);color:var(--yellow)}
.language{color:#fff;font-weight:700;font-size:1rem}
.hero{border-bottom:5px solid var(--aqua);background:var(--deep)}
.hero img{display:block;width:100%;height:clamp(230px,33.3vw,520px);object-fit:cover;object-position:52% 50%}
.opening{padding-top:2.25rem}
.kicker{margin:0;color:var(--aqua);font-weight:700}
h1,h2{font-family:var(--display);font-weight:400;line-height:1.12;text-wrap:balance;margin:0}
h1{font-size:clamp(2.35rem,7vw,4rem);margin-top:.35rem}
h2{font-size:clamp(1.7rem,4.5vw,2.3rem);color:var(--yellow);margin-bottom:1rem}
.deck{font-size:1.3rem;line-height:1.6;margin:1.1rem 0 1.6rem}
section.column{margin-top:4rem}
p{margin:0 0 1.1rem}
figure{margin:1.75rem 0}
figure img{display:block;width:100%;border:4px solid #fff;border-radius:8px}
.play{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:.5rem 1.75rem;border-radius:14px;background:var(--yellow);color:var(--ink);font:400 1.35rem/1.2 var(--display);text-decoration:none;box-shadow:0 5px 0 #c98f00}
.play:hover{background:#ffe85e}
.play:active{transform:translateY(4px);box-shadow:0 1px 0 #c98f00}
.board{padding:1.25rem;border-radius:18px;background:var(--deep);text-align:center}
.pans{display:grid;grid-template-columns:1fr auto 1fr;gap:.75rem;align-items:start}
.pan{display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:.3rem;height:200px;padding:.75rem;border-radius:14px;background:var(--felt);outline:2px dashed var(--thread);outline-offset:-8px}
.piece{width:60px;height:60px;transition:transform .45s,opacity .45s}
.egg{width:84px;height:84px}
.piece.melt{transform:scale(.2) rotate(40deg);opacity:0}
.equals{display:grid;place-items:center;width:2.5rem;height:200px;font:700 3rem/1 var(--body);color:var(--cream)}
.equals.uneven{color:#ff8577}
.board button{display:inline-flex;align-items:center;justify-content:center;gap:.35rem;min-height:48px;padding:.4rem 1rem;border:0;border-radius:12px;font:700 1rem/1.25 var(--body);cursor:pointer}
.board button[hidden]{display:none}
.side button{width:100%;margin-top:.75rem;background:var(--thread);color:var(--ink)}
.side button:disabled{opacity:.4;cursor:default}
.mini{width:28px;height:28px}
.status{display:grid;place-items:center;min-height:3.5em;margin:.75rem 0 .25rem;font-weight:700}
.board .reset{background:transparent;color:#fff;text-decoration:underline}
details{margin-top:.25rem}
summary{display:inline-block;padding:.6rem;color:var(--aqua);cursor:pointer}
details p{margin:.25rem 0}
.paper{list-style:none;margin:1.5rem 0;padding:.75rem 1.5rem;border-radius:14px;background:var(--cream);color:var(--ink)}
.paper li{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 1.5rem;padding:.8rem 0}
.paper li+li{border-top:2px dashed #b88b59}
.paper b{font-size:1.5rem;white-space:nowrap}
.paper li:last-child b{color:var(--red);font-size:1.9rem}
.route{margin:0 0 1.75rem;padding-left:1.5rem}
.route li{margin-bottom:.5rem;padding-left:.25rem}
.parents{margin-top:4.5rem;padding:3rem 0;background:var(--cream);color:var(--ink)}
.parents h2{color:var(--ink)}
.parents h3{margin:1.5rem 0 .25rem;font-size:1.2rem}
.parents p{margin:0}
footer{padding:2rem 0 3rem}
footer a{display:inline-flex;align-items:center;min-height:44px}
@media (max-width:520px){.board{padding:.75rem}.pans{gap:.25rem}.pan{height:210px;padding:.6rem}.equals{width:1.75rem;height:210px;font-size:2.2rem}.piece{width:46px;height:46px}.egg{width:66px;height:66px}.mini{width:22px;height:22px}.board button{padding:.4rem .5rem;font-size:.95rem}}
@media (prefers-reduced-motion:reduce){.piece{transition:none}}
`;

// Plays by the game's rules: a piece on one side unbalances the board until
// the other side gets the same piece, then fire and frost cancel in pairs.
export const script = `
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
