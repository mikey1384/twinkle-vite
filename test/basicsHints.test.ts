import assert from 'node:assert/strict';
import test from 'node:test';
import { basicsHint, nextHint, pasteHint, quizHint, starsHint, typeHint } from '../src/containers/MissionPage/Main/MissionModule/MemberMission/basicsHints';

const pc = { touch: false, shift: 'Shift', enter: 'return', back: 'delete' };
const phone = { touch: true, shift: 'Shift', enter: 'return', back: 'delete' };
const T = "Wow, it's snowing in the castle!\nCan the dragon come inside?";
const Q = 'My robot said, "Good morning!"\nThen it made ten pancakes.';
const say = (typed: string, text = T, device = pc) => typeHint(text, typed, device);

test('a line break left out is named, with the cursor on the spot', () => {
  const typed = "Wow, it's snowing in the castle! Can the dragon come inside?";
  const hint = say(typed);
  assert.match(hint!.text, /“Can” goes on a new line/);
  assert.deepEqual(hint!.keys, ['return']);
  assert.equal(typed.slice(hint!.select![0]), 'Can the dragon come inside?');
  assert.equal(T.slice(...hint!.mark!), 'Can');
  // doing just what it says passes
  assert.equal(say(typed.slice(0, hint!.select![0]) + '\n' + typed.slice(hint!.select![0])), null);
  assert.match(say(typed, T, phone)!.text, /Tap right before it and press return/);
});

test('each kind of slip gets its own words', () => {
  const cases: [string, RegExp][] = [
    ['', /still empty/],
    ["wow, it's", /The w needs to be a capital W/],
    ["WOW, it's", /should be “Wow”. Caps Lock/],
    ["Wow it's", /Put a comma \( , \) right after “Wow”/],
    ["Wow , it's", /There is a space before the comma \( , \) that shouldn’t be there/],
    ["Wow. it's", /need a comma \( , \), not a period/],
    ['Wow, its snowing', /Look at “its”. It needs an apostrophe .*“it's”/],
    ["Wow, i's snowing", /Look at “i's”. It should be “it's”/],
    ["Wow, it'ssnowing", /Put a space between “it's” and “snowing”/],
    ["Wow, it's  snowing", /too many spaces before “snowing”/],
    ["Wow, it's sno wing", /“snowing” is one word/],
    ["Wow, it's snwing in", /Look at “snwing”. It should be “snowing”/],
    ["Wow, it's snowing the castle!", /You skipped the word “in”. It goes right before “the”/],
    ["Wow, it's snowing in the !\nCan", /There is a space before|You skipped the word “castle”/],
    ["Wow, it's snowing in the the castle!", /“the” isn’t in the yellow box|You skipped/],
    ["Wow, it's snowing in th castle!", /Look at “th”. It should be “the”/],
    ["Wow, it's snowing in the castl!", /Look at “castl”. It should be “castle”/],
    ["Wow, it's snowing", /Perfect so far! Keep going. Next comes “in”/],
    ["Wow, it's snow", /Finish the word “snowing”/],
    ["Wow, it's snowing in the castle", /Next comes an exclamation mark/],
    ["Wow, it's snowing in the castle!", /This line is perfect/],
    ["Wow, it's\nsnowing", /“snowing” stays on the same line.*space bar/],
    ['Wow,x it', /“x” isn’t in the yellow box/],
    [T + ' yay', /something extra at the end: “yay”/]
  ];
  for (const [typed, words] of cases) assert.match(say(typed)?.text || 'none', words, typed);
  assert.match(say('My robot said, Good', Q)!.text, /Put a quotation mark .* right before “Good”/);
  assert.match(say('My robot said,"Good', Q)!.text, /Put a space between the comma .* and the quotation mark/);
  assert.match(say('My robot said, "Good morning!\nThen', Q)!.text, /quotation mark .* right after the exclamation mark/);
});

const fixed = (typed: string, [from, to, put]: [number, number, string]) => typed.slice(0, from) + put + typed.slice(to);
// does what the guide says until the guide has nothing left to say
function follow(start: string, text: string) {
  let typed = start;
  for (let turn = 0; turn < 60; turn++) {
    const hint = say(typed, text);
    if (!hint) return turn;
    const note = JSON.stringify([start, typed, hint]);
    if (!typed.trim()) {
      typed = text.slice(0, 1);
      continue;
    }
    assert.ok(hint.fix && hint.mark, note);
    assert.ok(hint.fix[0] <= hint.fix[1] && hint.fix[1] <= typed.length, note);
    assert.ok(hint.mark[0] <= hint.mark[1] && hint.mark[1] <= text.length, note);
    assert.doesNotMatch(hint.text, /“\s*”|undefined|NaN/, note);
    const next = fixed(typed, hint.fix);
    assert.notEqual(next, typed, note);
    typed = next;
  }
  assert.fail(`still stuck: ${JSON.stringify([start, typed, say(typed, text)])}`);
}

test('one slip takes one or two fixes, almost wherever it is', () => {
  let slow = 0;
  for (const text of [T, Q]) {
    for (let i = 0; i < text.length; i++) {
      for (const put of ['', 'x', ' ', '\n', ',', '"', '!']) {
        for (const cut of [0, 1]) if (follow(text.slice(0, i) + put + text.slice(i + cut), text) > 2) slow++;
      }
    }
  }
  assert.ok(slow <= 12, String(slow));
});

test('any mess gets to the right answer by doing what the guide says', () => {
  let seed = 7;
  const roll = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const bits = ['', ' ', '\n', ' \n ', 'x', 'the', '"', ',', '!', "'", 'Can', ' castle '];
  for (let run = 0; run < 20000; run++) {
    const text = run % 2 ? T : Q;
    let typed = text;
    for (let slips = 1 + roll(5); slips > 0; slips--) {
      const at = roll(typed.length + 1);
      typed = typed.slice(0, at) + bits[roll(bits.length)] + typed.slice(at + roll(4));
    }
    if (roll(6) === 0) typed = typed.toLowerCase();
    if (roll(6) === 0) typed = typed.slice(0, roll(typed.length + 1));
    follow(typed, text);
  }
});

test('the same text the server accepts needs no hint', () => {
  for (const text of [T, Q]) {
    for (const typed of [text, ` ${text} \n`, text.replace('\n', ' \n\n ')]) assert.equal(say(typed, text), null, typed);
  }
  assert.equal(say(T.replace("'", '’')), null);
});

test('pasting, stars and questions say what is left', () => {
  const word = 'pixel-comet-42';
  const link = `https://www.twin-kle.com/missions/basics?gate=${word}`;
  assert.match(pasteHint('word', word, '', word)!.text, /still empty/);
  assert.match(pasteHint('word', word, 'pixel', word)!.text, /only a part.*“pixel” to “et-42”/);
  assert.match(pasteHint('link', link, word, word)!.text, /That is the magic word/);
  assert.equal(pasteHint('link', link, ` ${link} `, word), null);
  const stars = [0, 2, 4, 8];
  assert.match(starsHint(stars, [])!.text, /Show the stars/);
  assert.match(starsHint(stars, [0, 2])!.text, /Find 2 more/);
  assert.match(starsHint(stars, [0, 2, 4, 7])!.text, /3 of your 4 are right/);
  assert.match(starsHint(stars, [0, 1, 2, 4, 8])!.text, /You picked 5/);
  assert.equal(starsHint(stars, [8, 4, 2, 0]), null);
  assert.deepEqual([quizHint([{ id: 'a' }, { id: 'b' }], { a: 0 })?.id, quizHint([{ id: 'a' }], { a: 0 })], ['b', null]);
  // the last page goes in order
  const page = { word, text: 'Go.', pattern: stars };
  assert.equal(basicsHint('final', page, { word }, pc)?.at, 'text');
  assert.equal(basicsHint('final', page, { word, text: 'Go.', pattern: stars }, pc), null);
});

test('the guide follows the box it pointed at, and never says yes too early', () => {
  const page = { word: 'pixel-comet-42', link: 'https://x.y/z', text: T, pattern: [0, 2, 4, 8] };
  const first = basicsHint('type', page, { text: 'wow, its' }, pc)!;
  const after = (shown: any, answer: any, key = 'type') => nextHint(shown, key, page, answer, pc);
  assert.equal(after(first, { text: 'ow, its' }), first);
  const moved = after(first, { text: 'Wow, its' })!;
  assert.match(moved.text, /^Fixed! Keep going/);
  const done = after(moved, { text: T })!;
  assert.match(done.text, /That’s it! Now press Check/);
  assert.equal(after(done, { text: T }), done);
  assert.equal(after(done, { text: T + 'x' }), null);
  const paste = basicsHint('copy', page, {}, pc)!;
  assert.match(after(paste, { word: page.word }, 'copy')!.text, /Now do the next part/);
  const stars = basicsHint('picture', page, { pattern: [0] }, pc)!;
  assert.match(after(stars, { pattern: [0, 1] }, 'picture')!.text, /You picked 2/);
  // wrong stars, and it doesn't say so before Check
  assert.match(after(stars, { pattern: [0, 1, 3, 5] }, 'picture')!.text, /four stars. Now press Check/);
});

test('a hint goes away as soon as its own spot is right', () => {
  const page = { word: 'pixel-comet-42', link: 'https://x.y/z', text: T };
  const go = (key: string, from: any, to: any) => {
    const first = basicsHint(key, page, from, pc)!;
    return [first.text, nextHint(first, key, page, to, pc)?.text || ''];
  };
  const line = "Wow, it's snowing in the castle!";
  for (const [from, to] of [
    [line, `${line}\n`],
    [`${line} can the`, `${line}\ncan the`],
    ['Wow,  its', 'Wow, its'],
    ['', 'W'],
    ['Wow,x its', 'Wow, its']
  ]) {
    const [was, now] = go('type', { text: from }, { text: to });
    assert.match(now, /Keep going/, JSON.stringify([from, to, was, now]));
  }
  const [, part] = go('copy', {}, { word: 'pixel' });
  assert.match(part, /only a part/);
  const [, cleared] = go('copy', { word: page.word, link: page.word }, { word: page.word, link: '' });
  assert.match(cleared, /still empty/);
  // halfway through fixing a word, it stays
  const [was, still] = go('type', { text: "Wow, it's snwing in" }, { text: "Wow, it's sn in" });
  assert.equal(still, was);
  assert.match(typeHint(Q, 'My robot said, " good morning!"', pc)!.text, /There is a space before “Good”/);
});

test('an emptied box and a removed extra word both move the hint on', () => {
  const page = { text: T };
  const next = (shown: any, text: string) => nextHint(shown, 'type', page, { text }, pc)?.text || '';
  const at = (text: string) => basicsHint('type', page, { text }, pc)!;
  const line = "Wow, it's snowing in the castle!";
  const foo = at(`${line} foo bar`);
  assert.match(foo.text, /foo/);
  assert.equal(next(foo, `${line} fo bar`), foo.text);
  assert.match(next(foo, `${line} bar`), /^Fixed!/);
  assert.match(next(at("Wow,!? it's"), "Wow,? it's"), /^Fixed!/);
  for (const shown of [foo, { at: 'text', text: 'That’s it! Now press Check.' }]) {
    assert.match(next(shown, ''), /This box is/);
  }
});

test('swapping or growing an extra piece is not fixing it', () => {
  const page = { text: T };
  const next = (from: string, to: string) => {
    const shown = basicsHint('type', page, { text: from }, pc)!;
    return [shown.text, nextHint(shown, 'type', page, { text: to }, pc)!.text];
  };
  for (const [from, to] of [["Wow,x it's", "Wow,a it's"], [`${T} yay`, `${T} yays`], [`${T} yay`, `${T} ya`], [`${T} yay`, `${T} ay`], ["Wow,xyz it's", "Wow,yz it's"]]) {
    const [was, now] = next(from, to);
    assert.equal(now, was);
  }
  assert.match(next("Wow,x it's", "Wow, it's")[1], /^Fixed!/);
  assert.match(next(`${T} yay`, T)[1], /That’s it/);
});

test('a mark after a gap is described by what stands before the gap', () => {
  assert.match(typeHint(Q, 'My robot said, Go', pc)!.text, /the comma \( , \) and a space/);
  assert.match(typeHint(Q, 'My robot said, !', pc)!.text, /After the comma \( , \) and a space you need/);
});

test('a text that starts with a mark is still a whole sentence', () => {
  for (const typed of ['Hi!', '!', 'Bye']) assert.doesNotMatch(typeHint('"Hello!"', typed, pc)!.text, /after \\.|after\s*\./);
});
