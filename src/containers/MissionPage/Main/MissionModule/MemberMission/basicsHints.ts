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
  // the quiz question it belongs to
  id?: string;
}

export interface Device {
  touch: boolean;
  enter: string;
  back: string;
}

const NAMES: Record<string, string> = {
  ',': 'a comma ( , )',
  '.': 'a period ( . )',
  '!': 'an exclamation mark ( ! )',
  '?': 'a question mark ( ? )',
  "'": "an apostrophe ( ' )",
  '"': 'a quotation mark ( " )'
};
const isWord = (letter = '') => /[A-Za-z0-9']/.test(letter);
const isSpace = (letter = '') => /\s/.test(letter);
const plain = (value: string) => value.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');

function wordAt(value: string, at: number): [number, number] {
  let start = at;
  let end = at;
  while (start > 0 && isWord(value[start - 1])) start--;
  while (end < value.length && isWord(value[end])) end++;
  return [start, end];
}
const skipSpaces = (value: string, from: number) => {
  let at = from;
  while (at < value.length && isSpace(value[at])) at++;
  return at;
};

// null when it matches. Spaces and empty lines around a line break don't count.
export function typeHint(text: string, typed: string, device: Device): Hint | null {
  const mine = plain(typed);
  let i = 0;
  let j = skipSpaces(mine, 0);
  if (j === mine.length) return { at: 'text', text: 'This box is still empty. Type the words from the yellow box here.' };
  while (i < text.length) {
    if (text[i] === '\n') {
      const next = skipSpaces(mine, j);
      if (!mine.slice(j, next).includes('\n')) break;
      j = next;
      i++;
    } else if (text[i] === mine[j]) {
      i++;
      j++;
    } else break;
  }
  if (i === text.length) {
    const extra = mine.slice(j).trim();
    return extra
      ? { at: 'text', text: `Every word is right! There is just something extra at the end: “${extra}”. Take it out.`, select: [j, mine.length] }
      : null;
  }

  const close = i > text.length / 2 ? 'So close! ' : '';
  const hint = (words: string, more: Partial<Hint> = {}): Hint => ({ at: 'text', text: close + words, ...more });
  const [from, to] = wordAt(text, i);
  const word = text.slice(from, to);
  const [myFrom, myTo] = wordAt(mine, j);
  const myWord = mine.slice(myFrom, myTo);
  const want = text[i];
  const got = mine[j];
  // the word that comes next, past any quotation mark
  let nextFrom = skipSpaces(text, i);
  while (nextFrom < text.length && !isWord(text[nextFrom])) nextFrom++;
  const next = text.slice(...wordAt(text, nextFrom));
  const nextMark: [number, number] = wordAt(text, nextFrom);
  const before = lastWord(text.slice(0, i));

  // they stopped early
  if (!mine.slice(j).trim()) {
    const end: [number, number] = [mine.length, mine.length];
    if (want === '\n') {
      return hint(
        `This line is perfect! Now start a new line and type the rest.${device.touch ? ` Press ${device.enter} on your keyboard.` : ''}`,
        { mark: nextMark, select: end, ...(device.touch ? {} : { keys: [device.enter] }) }
      );
    }
    if (NAMES[want]) return hint(`Perfect so far! Next comes ${NAMES[want]}.`, { mark: [i, i + 1], select: end });
    if (from < i && isWord(want)) return hint(`Perfect so far! Finish the word “${word}”.`, { mark: [from, to], select: end });
    return hint(`Perfect so far! Keep going. Next comes “${next}”.`, { mark: nextMark, select: end });
  }

  if (want === '\n') {
    const at = skipSpaces(mine, j);
    if (mine.slice(at, at + next.length).toLowerCase() === next.toLowerCase()) {
      return hint(
        device.touch
          ? `“${next}” goes on a new line. Tap right before “${next}” and press ${device.enter}.`
          : `“${next}” goes on a new line. I put your cursor right before it, so now just press`,
        { mark: nextMark, select: [at, at], ...(device.touch ? {} : { keys: [device.enter] }) }
      );
    }
  }
  // a line break in the wrong place, not a letter or a mark missing before it
  const rest = text.slice(skipSpaces(text, i), skipSpaces(text, i) + 2);
  if (got === '\n' && next && mine.slice(skipSpaces(mine, j)).startsWith(rest)) {
    const at = skipSpaces(mine, j);
    const joined = want === ' ' ? `, then press the space bar` : '';
    return hint(
      device.touch
        ? `“${next}” stays on the same line. Tap right before it and press ${device.back}${joined}.`
        : `“${next}” stays on the same line. I put your cursor right before it. Press ${device.back}${joined}.`,
      { mark: nextMark, select: [at, at] }
    );
  }
  if (isWord(want) && isWord(got) && want !== got && want.toLowerCase() === got.toLowerCase()) {
    const letter: [number, number] = [j, j + 1];
    if (want === want.toUpperCase()) {
      return hint(
        `Look at “${myWord}”. The ${got} needs to be a capital ${want}.${device.touch ? ` Press the up arrow on your keyboard, then ${want}.` : ' Press'}`,
        { mark: [i, i + 1], select: letter, ...(device.touch ? {} : { keys: ['Shift', want] }) }
      );
    }
    const caps = myWord.length > 1 && myWord === myWord.toUpperCase();
    return hint(`Look at “${myWord}”. It should be “${word}”, with a small ${want}.${caps ? ' Caps Lock may be on.' : ''}`, {
      mark: [from, to],
      select: letter
    });
  }
  if (NAMES[want]) {
    const mark: [number, number] = [i, i + 1];
    if (NAMES[got]) {
      return hint(`You need ${NAMES[want]} after “${before}”, not ${NAMES[got]}.`, { mark, select: [j, j + 1] });
    }
    if (want === "'" && word.length > 1) {
      return hint(`Look at “${myWord}”. It needs ${NAMES[want]}: “${word}”.`, { mark: [from, to], select: [j, j] });
    }
    // an opening quotation mark sits before its word
    if (want === '"' && isWord(text[i + 1])) {
      const quoted = text.slice(...wordAt(text, i + 1));
      return hint(`Put ${NAMES[want]} right before “${quoted}”.`, { mark, select: [j, j] });
    }
    if (isSpace(got) || got === undefined) {
      return hint(`Put ${NAMES[want]} right after “${before}”.`, { mark, select: [j, j] });
    }
  }
  if (want === ' ' && NAMES[got] && got === text[i + 1]) {
    return hint(`Put a space between the ${text[i - 1] === ',' ? 'comma' : 'word'} and the quotation mark.`, { mark: nextMark, select: [j, j] });
  }
  // a letter missing at the end of a word, or a word cut in two
  if (from < i && isWord(want) && (got === "'" || !isWord(got))) {
    return got === ' ' && text.slice(i, to) === mine.slice(...wordAt(mine, skipSpaces(mine, j)))
      ? hint(`“${word}” is one word. Take out the space inside it.`, { mark: [from, to], select: [j, j + 1] })
      : hint(`Look at “${myWord}”. It should be “${word}”.`, { mark: [from, to], select: [myFrom, myTo] });
  }
  if (NAMES[got] && !NAMES[want]) {
    return hint(`There is ${NAMES[got]} that isn’t in the yellow box. Take it out.`, {
      mark: isWord(want) ? [from, to] : nextMark,
      select: [j, j + 1]
    });
  }
  if (got === ' ' && isWord(want)) {
    return hint(`There is one space too many before “${word}”. Take it out.`, { mark: [from, to], select: [j, j + 1] });
  }
  if (want === ' ' && next && mine.slice(j, j + next.length).toLowerCase() === next.toLowerCase()) {
    return hint(`Put a space between “${before}” and “${next}”.`, { mark: nextMark, select: [j, j] });
  }
  // a whole word left out
  const after = text.slice(...wordAt(text, skipSpaces(text, to)));
  if (from === i && after && myWord.toLowerCase() === after.toLowerCase()) {
    return hint(`You skipped the word “${word}”. It goes right before “${after}”.`, { mark: [from, to], select: [j, j] });
  }
  if (myWord && word && myWord !== word) {
    return hint(`Look at “${myWord}”. It should be “${word}”.`, { mark: [from, to], select: [myFrom, myTo] });
  }
  if (myWord && !isWord(want)) {
    return hint(`“${myWord}” isn’t in the yellow box. Take it out.`, { mark: nextMark, select: [myFrom, myTo] });
  }
  return hint(`Look at the yellow part. Your line is a little different there.`, {
    mark: word ? [from, to] : nextMark,
    select: [j, j]
  });
}

const lastWord = (value: string) => {
  const words = value.match(/[A-Za-z0-9']+/g);
  return words ? words[words.length - 1] : '';
};

export function pasteHint(at: 'word' | 'link', source: string, pasted: string, magicWord: string, device: Device): Hint | null {
  const mine = pasted.trim();
  const thing = at === 'link' ? 'link' : 'word';
  if (mine === source) return null;
  if (!mine) return { at, text: `This box is still empty. Copy the ${thing} in the yellow box, then paste it here.` };
  const over = device.touch ? 'Clear this box, then paste again.' : 'I selected what’s in this box, so you can paste right over it.';
  const select: [number, number] = [0, pasted.length];
  if (at === 'link' && mine === magicWord) {
    return { at, text: `That is the magic word. This box needs the link above it. Copy the whole link. ${over}`, select };
  }
  if (source.includes(mine)) {
    return {
      at,
      text: `You copied only a part of it. Copy all of it, from “${source.slice(0, 5)}” to “${source.slice(-5)}”. ${over}`,
      select
    };
  }
  return { at, text: `That isn’t the ${thing} in the yellow box. Copy the yellow one again. ${over}`, select };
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

// The first thing to fix on a page, or null when it all looks right
export function basicsHint(key: string, page: any, answer: any, device: Device): Hint | null {
  const word = () => pasteHint('word', page.word, answer.word || '', page.word, device);
  const text = () => typeHint(page.text, answer.text || '', device);
  const stars = () => starsHint(page.pattern || [], answer.pattern || []);
  if (key === 'type') return text();
  if (key === 'copy') return word() || pasteHint('link', page.link, answer.link || '', page.word, device);
  if (key === 'picture') return stars();
  if (key === 'safe') return quizHint(page.questions || [], answer.choices || {});
  if (key === 'final') return word() || text() || stars();
  return null;
}
