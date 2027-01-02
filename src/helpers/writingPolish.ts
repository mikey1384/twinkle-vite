// Same limits and counting as the API's polishWriting route: Unicode code
// points of the trimmed text, so an emoji is one character.
const POLISH_MIN_LENGTH = 10;
const POLISH_MAX_LENGTH = 6000;

export function isPolishableText(text: string) {
  const { length } = Array.from(text.trim());
  return length >= POLISH_MIN_LENGTH && length <= POLISH_MAX_LENGTH;
}

// What someone wrote in their own words once they add to a polished draft: their
// first draft plus what they added before or after the polished words. Undo and
// the "original draft" keep the addition. An edit inside the polished words
// can't be told apart, so the first draft stays as it was.
export function ownWords(original: string, polished: string, now: string) {
  const core = polished.trim();
  const at = core ? now.indexOf(core) : -1;
  if (at < 0) return original;
  return now.slice(0, at) + original.trim() + now.slice(at + core.length);
}
