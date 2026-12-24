import assert from 'node:assert/strict';
import test from 'node:test';
import { basicsHint, pasteHint, quizHint, starsHint, typeHint } from '../src/containers/MissionPage/Main/MissionModule/MemberMission/basicsHints';

const pc = { touch: false, enter: 'return', back: 'delete' };
const phone = { touch: true, enter: 'return', back: 'delete' };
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
  assert.match(say(typed, T, phone)!.text, /Tap right before “Can” and press return/);
});

test('each kind of slip gets its own words', () => {
  const cases: [string, RegExp][] = [
    ['', /still empty/],
    ['wow', /Look at “wow”. The w needs to be a capital W/],
    ['WOW', /should be “Wow”, with a small o. Caps Lock/],
    ["Wow it's", /Put a comma \( , \) right after “Wow”/],
    ["Wow. it's", /You need a comma \( , \) after “Wow”, not a period/],
    ['Wow, its snowing', /Look at “its”. It needs an apostrophe .*“it's”/],
    ["Wow, it'ssnowing", /Put a space between “it's” and “snowing”/],
    ["Wow, it's  snowing", /one space too many before “snowing”/],
    ["Wow, it's sno wing", /“snowing” is one word/],
    ["Wow, it's snwing in", /Look at “snwing”. It should be “snowing”/],
    ["Wow, it's snowing the castle!", /You skipped the word “in”. It goes right before “the”/],
    ["Wow, it's snowing", /Perfect so far! Keep going. Next comes “in”/],
    ["Wow, it's snow", /Finish the word “snowing”/],
    ["Wow, it's snowing in the castle", /Next comes an exclamation mark/],
    ["Wow, it's snowing in the castle!", /This line is perfect/],
    ["Wow, it's\nsnowing", /“snowing” stays on the same line.*space bar/],
    ["Wow, i's snowing", /Look at “i's”. It should be “it's”/],
    ["Wow, it's snowing in th castle!", /Look at “th”. It should be “the”/],
    ["Wow, it's snowing in the castl!", /Look at “castl”. It should be “castle”/],
    ['Wow,x it', /“x” isn’t in the yellow box/],
    ["Wow, it's snowing in the castle!x", /“x” isn’t in the yellow box/],
    [T + ' yay', /something extra at the end: “yay”/]
  ];
  for (const [typed, words] of cases) assert.match(say(typed)?.text || 'none', words, typed);
  assert.match(say('My robot said,"Good', Q)!.text, /Put a space between the comma and the quotation mark/);
  assert.match(say("Wow, it' snowing")!.text, /Look at “it'”. It should be “it's”/);
  assert.match(say('My robot said, Good', Q)!.text, /Put a quotation mark .* right before “Good”/);
  assert.match(say('My robot said, "Good morning!\nThen', Q)!.text, /quotation mark/);
});

test('the same text the server accepts needs no hint', () => {
  for (const text of [T, Q]) {
    for (const typed of [text, ` ${text} \n`, text.replace('\n', ' \n\n ')]) assert.equal(say(typed, text), null, typed);
  }
  assert.equal(say(T.replace("'", '’')), null);
});

test('every single slip gets a hint, and its marks stay inside the text', () => {
  for (const text of [T, Q]) {
    for (let i = 0; i < text.length; i++) {
      for (const typed of [text.slice(0, i) + text.slice(i + 1), text.slice(0, i) + 'x' + text.slice(i), text.slice(0, i), text.slice(0, i) + ' ' + text.slice(i), text.slice(0, i) + '\n' + text.slice(i)]) {
        const hint = say(typed, text);
        const same = typed.trim().replace(/\s*\n\s*/g, '\n') === text;
        assert.equal(hint === null, same, JSON.stringify(typed));
        if (!hint) continue;
        assert.doesNotMatch(hint.text, /“”|undefined/, JSON.stringify([typed, hint.text]));
        const [a, b] = hint.select || [0, 0];
        assert.ok(a <= b && b <= typed.length, JSON.stringify([typed, hint]));
        const [c, d] = hint.mark || [0, 0];
        assert.ok(c <= d && d <= text.length, JSON.stringify([typed, hint]));
      }
    }
  }
});

test('pasting, stars and questions say what is left', () => {
  const word = 'pixel-comet-42';
  const link = `https://www.twin-kle.com/missions/basics?gate=${word}`;
  assert.match(pasteHint('word', word, '', word, pc)!.text, /still empty/);
  assert.match(pasteHint('word', word, 'pixel', word, pc)!.text, /only a part.*“pixel” to “et-42”/);
  assert.match(pasteHint('link', link, word, word, pc)!.text, /That is the magic word/);
  assert.equal(pasteHint('link', link, ` ${link} `, word, pc), null);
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
