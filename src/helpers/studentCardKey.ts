// A one-use card is shared as a URL fragment and redeemed in POST bodies.
// A broken fragment must not fall through to the ordinary class-code flow.
export function isStudentCardKey(key: string) {
  return /^student-[A-Za-z0-9_-]{32}$/.test(key);
}

export function parseStudentCardKey(param: string, hash: string) {
  if (param !== 'student') return isStudentCardKey(param) ? '' : null;
  const key = hash.replace(/^#card=/, 'student-');
  return isStudentCardKey(key) ? key : '';
}
