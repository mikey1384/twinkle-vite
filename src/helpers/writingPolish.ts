// Same limits and counting as the API's polishWriting route: Unicode code
// points of the trimmed text, so an emoji is one character.
const POLISH_MIN_LENGTH = 10;
const POLISH_MAX_LENGTH = 6000;

export function isPolishableText(text: string) {
  const { length } = Array.from(text.trim());
  return length >= POLISH_MIN_LENGTH && length <= POLISH_MAX_LENGTH;
}
