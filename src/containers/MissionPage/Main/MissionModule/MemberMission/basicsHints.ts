// What Zero or Ciel says when a Computer Basics page isn't right yet: the one
// next thing to fix, in plain words. The server still decides if a page passes
// (twinkle-api helpers/missions/basicsPages.ts).
export interface Hint {
  // where the guide speaks: under this box
  at: 'word' | 'link' | 'text' | 'stars' | 'quiz' | '';
  text: string;
  // keys to press now, drawn after the words
  keys?: string[];
  // the part of the yellow box this is about
  mark?: [number, number];
  // what to select in the member's own box, so the fix is one key away
  select?: [number, number];
  // the change that puts this one thing right: replace this part of their text
  fix?: [number, number, string];
  // how many pieces before it are right, and what stands there now
  step?: number;
  got?: string;
  // their text from the fix on, and what is left once a wrong piece is out
  rest?: string;
  after?: string;
  // the quiz question it belongs to
  id?: string;
}

export interface Device {
  touch: boolean;
  shift: string;
  enter: string;
  back: string;
}

const NAMES: Record<string, string> = {
  ',': 'comma ( , )',
  '.': 'period ( . )',
  '!': 'exclamation mark ( ! )',
  '?': 'question mark ( ? )',
  '"': 'quotation mark ( " )'
};
const named = (mark: string) => NAMES[mark] || `“${mark}”`;
const aMark = (mark: string) => (NAMES[mark] ? `${/^[aeiou]/.test(NAMES[mark]) ? 'an' : 'a'} ${NAMES[mark]}` : `a “${mark}”`);
const plain = (value: string) => value.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');

interface Token {
  kind: 'word' | 'mark' | 'space' | 'break' | 'end';
  value: string;
  from: number;
  to: number;
}
function tokens(value: string): Token[] {
  const start = value.length - value.trimStart().length;
  const end = value.trimEnd().length;
  const found: Token[] = [];
  for (const match of value.slice(start, end).matchAll(/[A-Za-z0-9']+|\s+|[^\sA-Za-z0-9']/g)) {
    const text = match[0];
    const kind = /\s/.test(text) ? (text.includes('\n') ? 'break' : 'space') : /[A-Za-z0-9']/.test(text) ? 'word' : 'mark';
    const from = start + match.index;
    found.push({ kind, value: kind === 'break' ? '\n' : text, from, to: from + text.length });
  }
  return found;
}

// close enough to be the same word with a slip in it
function alike(a: Token, b: Token) {
  if (a.kind !== b.kind) return false;
  const [one, two] = [a.value.toLowerCase(), b.value.toLowerCase()];
  if (one === two) return true;
  if (a.kind !== 'word') return false;
  let steps = Array.from({ length: two.length + 1 }, (_, n) => n);
  for (let x = 1; x <= one.length; x++) {
    const row = [x];
    for (let y = 1; y <= two.length; y++) {
      row.push(Math.min(steps[y] + 1, row[y - 1] + 1, steps[y - 1] + (one[x - 1] === two[y - 1] ? 0 : 1)));
    }
    steps = row;
  }
  return steps[two.length] <= Math.floor(Math.max(one.length, two.length) / 3);
}

// null when it matches. Spaces and empty lines around a line break don't count.
export function typeHint(text: string, typed: string, device: Device): Hint | null {
  const want = tokens(text);
  const mine = tokens(plain(typed));
  if (!mine.length) return { at: 'text', text: 'This box is still empty. Type the words from the yellow box here.' };
  let n = 0;
  while (n < want.length && n < mine.length && want[n].kind === mine[n].kind && want[n].value === mine[n].value) n++;
  if (n === want.length && n === mine.length) return null;

  const none = (at: number): Token => ({ kind: 'end', value: '', from: at, to: at });
  const w = (k = 0) => want[n + k] || none(text.length);
  const m = (k = 0) => mine[n + k] || none(mine[mine.length - 1].to);
  const [need, got] = [w(), m()];
  const gap = (token: Token) => token.kind === 'space' || token.kind === 'break';
  const called = (token: Token) => (token.kind === 'word' ? `“${token.value}”` : `the ${named(token.value)}`);
  const before = !n
    ? ''
    : gap(want[n - 1])
      ? `${called(want[n - 2])} and a ${want[n - 1].kind === 'break' ? 'new line' : 'space'}`
      : called(want[n - 1]);
  // the next thing that isn't a gap
  const next = gap(need) ? w(1) : need;
  const nextName = called(next);
  const close = n > want.length / 2 ? 'So close! ' : '';
  // `fix` is also what the guide selects, so pressing the key is enough
  const hint = (words: string, fix: [number, number, string], more: Partial<Hint> = {}): Hint => ({
    at: 'text',
    text: close + words,
    fix,
    select: [fix[0], fix[1]],
    mark: [next.from, next.to],
    step: n,
    got: got.kind,
    ...more
  });
  const key = (...keys: string[]) => (device.touch ? {} : { keys });
  const takeOut = (words: string, from: number, to: number) => hint(`${words} Take it out.`, [from, to, '']);
  const newLine = (at: number) =>
    hint(
      device.touch
        ? `${nextName} goes on a new line. Tap right before it and press ${device.enter}.`
        : `${nextName} goes on a new line. I put your cursor right before it, so now just press`,
      [at, at, '\n'],
      key(device.enter)
    );
  const spaceBetween = (at: number) => hint(`Put a space between ${before} and ${nextName}.`, [at, at, ' ']);

  // everything is there, and more
  if (need.kind === 'end') {
    const extra = plain(typed).slice(got.from).trim();
    return takeOut(`Every word is right! There is just something extra at the end: “${extra}”.`, mine[n - 1].to, typed.length);
  }

  // they stopped early
  if (got.kind === 'end') {
    const rest = [got.to, typed.length] as const;
    if (need.kind === 'break' && typed.slice(got.to).includes('\n')) {
      return hint(`Perfect so far! Keep going. Next comes ${nextName}.`, [typed.length, typed.length, next.value]);
    }
    if (need.kind === 'break') {
      return hint(
        `This line is perfect! Now start a new line and type the rest.${device.touch ? ` Press ${device.enter} on your keyboard.` : ''}`,
        [...rest, '\n'],
        key(device.enter)
      );
    }
    return need.kind === 'mark'
      ? hint(`Perfect so far! Next comes ${aMark(need.value)}, right after ${before}.`, [...rest, need.value])
      : hint(`Perfect so far! Keep going. Next comes ${nextName}.`, [...rest, gap(need) ? ` ${next.value}` : need.value]);
  }

  if (gap(got)) {
    if (need.kind === 'break') {
      return alike(m(1), w(1)) || m(1).kind !== 'word'
        ? newLine(got.to)
        : takeOut(`“${m(1).value}” isn’t in the yellow box.`, got.from, m(1).to);
    }
    if (need.kind === 'space') {
      return got.kind === 'break'
        ? hint(
            device.touch
              ? `${nextName} stays on the same line as ${before}. Take out the new line and put a space there.`
              : `${nextName} stays on the same line as ${before}. I selected the gap, so now just press the space bar.`,
            [got.from, got.to, ' ']
          )
        : hint(
            device.touch
              ? `There are too many spaces before ${nextName}. Leave just one.`
              : `There are too many spaces before ${nextName}. I selected them, so now just press the space bar once.`,
            [got.from, got.to, ' ']
          );
    }
    if (m(1).kind === need.kind && m(1).value === need.value) {
      return takeOut(`There is ${got.kind === 'break' ? 'a new line' : 'a space'} before ${nextName} that shouldn’t be there.`, got.from, got.to);
    }
    if (alike(m(1), need)) return takeOut(`There is ${got.kind === 'break' ? 'a new line' : 'a space'} before ${nextName} that shouldn’t be there.`, got.from, got.to);
    return need.kind === 'mark'
      ? hint(before ? `Put ${aMark(need.value)} right after ${before}.` : `Start with ${aMark(need.value)}.`, [got.from, got.from, need.value])
      : hint(`${nextName} comes right after ${before}, with no space.`, [got.from, got.to, need.value]);
  }

  // a gap is missing, or something extra sits there
  if (gap(need)) {
    if (alike(got, w(1))) return need.kind === 'break' ? newLine(got.from) : spaceBetween(got.from);
    return takeOut(got.kind === 'word' ? `“${got.value}” isn’t in the yellow box.` : extraMark(got.value), got.from, got.to);
  }

  if (need.kind === 'mark') {
    if (got.kind === 'word') {
      return alike(got, w(1))
        ? hint(`Put ${aMark(need.value)} right before “${w(1).value}”.`, [got.from, got.from, need.value])
        : hint(before ? `Put ${aMark(need.value)} right after ${before}.` : `Start with ${aMark(need.value)}.`, [got.from, got.from, need.value]);
    }
    if (m(1).value === need.value) return takeOut(extraMark(got.value), got.from, got.to);
    if (w(1).value === got.value) return hint(before ? `Put ${aMark(need.value)} right after ${before}.` : `Start with ${aMark(need.value)}.`, [got.from, got.from, need.value]);
    return hint(`${before ? `After ${before} you` : 'You'} need ${aMark(need.value)}, not ${aMark(got.value)}.`, [got.from, got.to, need.value]);
  }

  // a word is next
  if (got.kind === 'mark') {
    return w(1).value === got.value && m(1).value !== need.value
      ? hint(`You skipped the word “${need.value}”. It goes right before the ${named(got.value)}.`, [got.from, got.from, need.value])
      : takeOut(extraMark(got.value), got.from, got.to);
  }
  if (got.value.toLowerCase() === need.value.toLowerCase()) {
    const off = [...need.value].flatMap((letter, at) => (letter === got.value[at] ? [] : [at]));
    if (off.length > 1) {
      return hint(`Look at “${got.value}”. It should be “${need.value}”. Caps Lock may be on.`, [got.from, got.to, need.value]);
    }
    const [right, wrong, at] = [need.value[off[0]], got.value[off[0]], got.from + off[0]];
    return right === right.toUpperCase()
      ? hint(
          device.touch
            ? `Look at “${got.value}”. Take out the ${wrong} and type a capital ${right}. The up arrow on your keyboard makes capitals.`
            : `Look at “${got.value}”. The ${wrong} needs to be a capital ${right}. I selected it, so now just press`,
          [at, at + 1, right],
          key(device.shift, right)
        )
      : hint(`Look at “${got.value}”. It should be “${need.value}”, with a small ${right}.`, [at, at + 1, right]);
  }
  // two words run together
  const joined: Token = { ...got, value: got.value.slice(need.value.length) };
  if (got.value.startsWith(need.value) && gap(w(1)) && joined.value.length > 1 && alike(joined, w(2))) {
    const at = got.from + need.value.length;
    return w(1).kind === 'break'
      ? hint(`“${w(2).value}” goes on a new line.`, [at, at, '\n'], { mark: [w(2).from, w(2).to], ...key(device.enter) })
      : hint(`Put a space between “${need.value}” and “${w(2).value}”.`, [at, at, ' '], { mark: [need.from, w(2).to] });
  }
  if (gap(m(1)) && got.value + m(2).value === need.value) {
    return takeOut(`“${need.value}” is one word. There is ${m(1).kind === 'break' ? 'a new line' : 'a space'} inside it.`, m(1).from, m(1).to);
  }
  // a gap or a mark typed where a letter goes
  const halves: Token = { ...got, value: got.value + m(2).value };
  if (
    (gap(m(1)) || m(1).kind === 'mark') &&
    m(2).kind === 'word' && !alike(m(2), w(2)) && need.value.length === halves.value.length + 1 && alike(halves, need)) {
    return hint(`Look at “${got.value}${gap(m(1)) ? ' ' : m(1).value}${m(2).value}”. It should be “${need.value}”.`, [got.from, m(2).to, need.value]);
  }
  if (m(1).kind === 'mark' && got.value + m(2).value === need.value) return takeOut(extraMark(m(1).value), m(1).from, m(1).to);
  if (need.value.replace(/'/g, '') === got.value) {
    const at = got.from + need.value.indexOf("'");
    return hint(`Look at “${got.value}”. It needs an apostrophe ( ' ): “${need.value}”.`, [at, at, "'"]);
  }
  if (!alike(got, need)) {
    if (gap(w(1)) && w(2).kind === 'word' && got.value.toLowerCase() === w(2).value.toLowerCase()) {
      return hint(`You skipped the word “${need.value}”. It goes right before “${w(2).value}”.`, [
        got.from,
        got.from,
        need.value + (w(1).kind === 'break' ? '\n' : ' ')
      ]);
    }
    if (gap(m(1)) && m(2).value === need.value) return takeOut(`“${got.value}” isn’t in the yellow box.`, got.from, m(2).from);
  }
  if (m(1).kind === 'end' && need.value.startsWith(got.value)) {
    return hint(`Perfect so far! Finish the word “${need.value}”.`, [got.to, typed.length, need.value.slice(got.value.length)]);
  }
  return hint(`Look at “${got.value}”. It should be “${need.value}”.`, [got.from, got.to, need.value]);
}
const extraMark = (mark: string) => `There is ${aMark(mark)} that isn’t in the yellow box.`;

export function pasteHint(at: 'word' | 'link', source: string, pasted: string, magicWord: string): Hint | null {
  const mine = pasted.trim();
  const thing = at === 'link' ? 'link' : 'word';
  if (mine === source) return null;
  if (!mine) return { at, text: `This box is still empty. Copy the ${thing} in the yellow box, then paste it here.` };
  // pasting always replaces what the box holds
  if (at === 'link' && mine === magicWord) {
    return { at, text: 'That is the magic word. This box needs the link above it. Copy the whole link and paste it here.' };
  }
  if (source.includes(mine)) {
    return { at, text: `You copied only a part of it. Copy all of it, from “${source.slice(0, 5)}” to “${source.slice(-5)}”, and paste it here again.` };
  }
  return { at, text: `That isn’t the ${thing} in the yellow box. Copy the yellow one again and paste it here.` };
}

export function starsHint(pattern: number[], picked: number[]): Hint | null {
  const at = 'stars' as const;
  const right = picked.filter((star) => pattern.includes(star)).length;
  if (!picked.length) {
    return { at, text: 'Press “Show the stars” and take a screenshot while they shine. Then open it here and press the four stars you see.' };
  }
  if (picked.length < pattern.length) {
    const left = pattern.length - picked.length;
    return { at, text: `You picked ${picked.length}, but four stars were shining. Find ${left} more in your screenshot.` };
  }
  if (picked.length > pattern.length) {
    return { at, text: `You picked ${picked.length}, but only four stars were shining. Press a star again to take it out.` };
  }
  if (right === pattern.length) return null;
  return {
    at,
    text: `${right ? `${right} of your 4 ${right === 1 ? 'is' : 'are'} right!` : 'Not these four.'} Look at your screenshot again, one row at a time.`
  };
}

export function quizHint(questions: { id: string }[], choices: Record<string, number>): Hint | null {
  const left = questions.filter(({ id }) => choices[id] === undefined);
  if (!left.length) return null;
  return {
    at: 'quiz',
    id: left[0].id,
    text: left.length === 1 ? 'This is the last one. Pick an answer here.' : `You have ${left.length} questions left. Start with this one.`
  };
}

export function boxHint(at: Hint['at'], page: any, answer: any, device: Device): Hint | null {
  if (at === 'word') return pasteHint('word', page.word, answer.word || '', page.word);
  if (at === 'link') return pasteHint('link', page.link, answer.link || '', page.word);
  if (at === 'text') {
    const text = answer.text || '';
    const hint = typeHint(page.text, text, device);
    return hint?.fix ? { ...hint, rest: text.slice(hint.fix[0]).trim(), after: text.slice(hint.fix[1]).trim() } : hint;
  }
  if (at === 'stars') return starsHint(page.pattern || [], answer.pattern || []);
  if (at === 'quiz') return quizHint(page.questions || [], answer.choices || {});
  return null;
}
const BOXES: Record<string, Hint['at'][]> = {
  type: ['text'],
  copy: ['word', 'link'],
  picture: ['stars'],
  safe: ['quiz'],
  final: ['word', 'text', 'stars']
};

// The first thing to fix on a page, or null when it all looks right
export function basicsHint(key: string, page: any, answer: any, device: Device): Hint | null {
  for (const at of BOXES[key] || []) {
    const hint = boxHint(at, page, answer, device);
    if (hint) return hint;
  }
  return null;
}

const KEEP_GOING = 'Keep going. Press Check when you want me to look again.';

// What the guide says while the member works on the box it pointed at. It never
// says whether the stars are right: that is for Check.
export function nextHint(shown: Hint, key: string, page: any, answer: any, device: Device): Hint | null {
  const { at } = shown;
  const say = (text: string): Hint => (text === shown.text ? shown : { at, text });
  if (at === 'stars') {
    return (answer.pattern || []).length === (page.pattern || []).length
      ? say('That’s four stars. Now press Check.')
      : starsHint(page.pattern || [], answer.pattern || []);
  }
  if (at === 'quiz' || !at) return null;
  const left = boxHint(at, page, answer, device);
  if (!left) return say(basicsHint(key, page, answer, device) ? 'That’s it! Now do the next part.' : 'That’s it! Now press Check.');
  // a paste is one move: say what is wrong with this one
  if (at !== 'text') return left.text === shown.text ? shown : left;
  if (!(answer.text || '').trim()) return left.text === shown.text ? shown : left;
  if (shown.step === undefined) {
    // they are typing on, or they undid what was right
    return shown.text.startsWith('This box') ? say(KEEP_GOING) : shown.text.includes(KEEP_GOING) ? shown : null;
  }
  if (left.step === undefined) return shown;
  // past that spot, or the extra thing is out and the rest still stands
  const out = shown.fix?.[2] === '' && left.step === shown.step && (shown.after || '').endsWith(left.rest || '');
  const passed = left.step > shown.step || out;
  // they had stopped early, and typed on
  const typedOn = shown.got === 'end' && left.text !== shown.text && left.step >= shown.step;
  return passed || typedOn ? say(typedOn ? KEEP_GOING : `Fixed! ${KEEP_GOING}`) : shown;
}
